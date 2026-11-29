-- Move from persistent Notebook sessions to bounded one-shot execution jobs.
-- The 4 vCPU / 8 GiB / 24 GiB floor remains gated by security attestation;
-- capacity acceptance still requires a real 8-job load test.

insert into public.runtime_settings (setting_key, setting_value, description, updated_by, updated_at)
select
    'execution.concurrent_job_limit',
    setting_value,
    'Configured maximum concurrent one-shot Notebook jobs, including automated tests; admission is not implemented yet',
    updated_by,
    now()
from public.runtime_settings
where setting_key = 'interactive.session_limit'
on conflict (setting_key) do nothing;

insert into public.runtime_settings (setting_key, setting_value, description, updated_by, updated_at)
values (
    'execution.concurrent_job_limit',
    '{"value":8}'::jsonb,
    'Configured maximum concurrent one-shot Notebook jobs, including automated tests; admission is not implemented yet',
    null,
    now()
)
on conflict (setting_key) do nothing;

update public.runtime_settings
set description = 'Configured maximum concurrent one-shot Notebook jobs, including automated tests; admission is not implemented yet'
where setting_key = 'execution.concurrent_job_limit';

delete from public.runtime_settings where setting_key = 'interactive.session_limit';

create or replace function public.admin_update_runtime_setting(p_setting_key text, p_setting_value jsonb, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_setting_key !~ '^[a-z0-9._-]{2,100}$'
       or p_setting_key ~* '(secret|token|password|credential|private[_-]?key|service[_-]?role|api[_-]?key)'
       or p_setting_value::text ~* '"[^"]*(secret|token|password|credential|private[_-]?key|service[_-]?role|api[_-]?key)[^"]*"[[:space:]]*:'
       or length(trim(coalesce(p_reason, ''))) = 0
       or octet_length(p_setting_value::text) > 32768 then
        raise exception 'Invalid runtime setting or audit reason' using errcode = '22023';
    end if;
    if p_setting_key = 'interactive.session_limit' then
        raise exception 'Persistent interactive session limit is retired' using errcode = '22023';
    end if;
    if p_setting_key = 'execution.concurrent_job_limit'
       and (jsonb_typeof(p_setting_value) is distinct from 'object'
            or coalesce(p_setting_value ->> 'value', '') !~ '^[1-8]$') then
        raise exception 'Concurrent one-shot job limit must be an integer from 1 through 8' using errcode = '22023';
    end if;
    insert into public.runtime_settings (setting_key, setting_value, updated_by, updated_at)
    values (p_setting_key, p_setting_value, (select auth.uid()), now())
    on conflict (setting_key) do update set
        setting_value = excluded.setting_value,
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason)
    values ((select auth.uid()), 'runtime_setting_updated', 'runtime_setting', p_setting_key, 'success', p_reason);
end;
$$;

revoke all on function public.admin_update_runtime_setting(text, jsonb, text) from public, anon, authenticated;
grant execute on function public.admin_update_runtime_setting(text, jsonb, text) to authenticated;

create or replace function private.can_submit_task(p_offering_id uuid, p_task_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.tasks t
        join public.class_course_offerings o on o.course_version_id = t.course_version_id
        join public.classes c on c.id = o.class_id
        left join public.offering_task_rules r on r.offering_id = o.id and r.task_id = t.id
        where t.id = p_task_id
          and o.id = p_offering_id
          and o.status = 'active'::public.offering_status
          and c.status = 'active'
          and t.kind = 'notebook'::public.task_kind
          and private.has_class_role(o.class_id, 'student'::public.app_role)
          and private.is_task_open(o.id, t.id)
          and (coalesce(r.due_at_override, t.due_at) is null
               or coalesce(r.due_at_override, t.due_at) >= now())
          and exists (
              select 1 from public.managed_environments e
              where e.environment_key = t.environment_key and e.status = 'active'
          )
          and exists (
              select 1 from public.execution_nodes n
              where n.status = 'healthy'
                and n.last_heartbeat_at >= now() - interval '90 seconds'
                and n.cpu_capacity >= 4
                and n.memory_capacity_mib >= 8192
                and n.disk_capacity_mib >= 24576
                and n.security_attested
                and n.seccomp_profile_digest is not null
                and n.apparmor_profile_digest is not null
                and n.apparmor_profile_name = 'zentrix-executor'
                and n.rootless_runtime
                and n.network_isolation_verified
                and n.read_only_root_verified
                and n.no_host_mounts_verified
                and n.resource_limits_verified
                and n.hidden_test_isolation_verified
                and n.last_security_check_at >= now() - interval '24 hours'
                and n.last_security_check_at <= now()
          )
    );
$$;

revoke all on function private.can_submit_task(uuid, uuid) from public, anon, authenticated;
grant execute on function private.can_submit_task(uuid, uuid) to authenticated;

create or replace function public.server_submit_notebook_snapshot(
    p_student_id uuid,
    p_offering_id uuid,
    p_task_id uuid,
    p_idempotency_key uuid,
    p_document_snapshot jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_environment_key text;
    v_submission_id uuid;
begin
    if coalesce(auth.role(), '') <> 'service_role' then
        raise exception 'Server submission role required' using errcode = '42501';
    end if;
    if p_student_id is null or p_offering_id is null or p_task_id is null or p_idempotency_key is null
       or jsonb_typeof(p_document_snapshot) is distinct from 'object'
       or octet_length(p_document_snapshot::text) > 10485760 then
        raise exception 'Invalid notebook snapshot' using errcode = '22023';
    end if;

    select t.environment_key into v_environment_key
    from public.tasks t
    join public.course_versions v on v.id = t.course_version_id and v.status = 'published'::public.version_status
    join public.class_course_offerings o on o.course_version_id = v.id and o.id = p_offering_id and o.status = 'active'::public.offering_status
    join public.classes c on c.id = o.class_id and c.status = 'active'
    join public.profiles p on p.user_id = p_student_id and p.role = 'student'::public.app_role
         and p.status = 'active'::public.account_status and not p.must_change_password
    join public.class_memberships m on m.class_id = c.id and m.student_id = p.user_id and m.removed_at is null
    left join public.offering_task_rules r on r.offering_id = o.id and r.task_id = t.id
    where t.id = p_task_id
      and t.kind = 'notebook'::public.task_kind
      and t.environment_key is not null
      and (coalesce(r.available_from_override, t.available_from) is null
           or coalesce(r.available_from_override, t.available_from) <= now())
      and (coalesce(r.due_at_override, t.due_at) is null
           or coalesce(r.due_at_override, t.due_at) >= now());
    if v_environment_key is null then
        raise exception 'Student, task, class arrangement, or submission window is unavailable' using errcode = '42501';
    end if;
    if not exists (
        select 1 from public.managed_environments e
        where e.environment_key = v_environment_key and e.status = 'active'
    ) then
        raise exception 'Task environment is not active' using errcode = '55000';
    end if;
    if not exists (
        select 1 from public.execution_nodes n
        where n.status = 'healthy'
          and n.last_heartbeat_at between now() - interval '90 seconds' and now()
          and n.cpu_capacity >= 4
          and n.memory_capacity_mib >= 8192
          and n.disk_capacity_mib >= 24576
          and n.security_attested
          and n.seccomp_profile_digest is not null
          and n.apparmor_profile_digest is not null
          and n.apparmor_profile_name = 'zentrix-executor'
          and n.rootless_runtime
          and n.network_isolation_verified
          and n.read_only_root_verified
          and n.no_host_mounts_verified
          and n.resource_limits_verified
          and n.hidden_test_isolation_verified
          and n.last_security_check_at between now() - interval '24 hours' and now()
    ) then
        raise exception 'Execution service is not verified' using errcode = '55000';
    end if;

    insert into public.submission_snapshots (student_id, offering_id, task_id, idempotency_key, document_snapshot, environment_key)
    values (p_student_id, p_offering_id, p_task_id, p_idempotency_key, p_document_snapshot, v_environment_key)
    returning id into v_submission_id;
    return v_submission_id;
end;
$$;

revoke all on function public.server_submit_notebook_snapshot(uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.server_submit_notebook_snapshot(uuid, uuid, uuid, uuid, jsonb) to service_role;

create or replace function public.executor_claim_next_test(p_node_key text)
returns table (
    test_run_id uuid,
    submission_id uuid,
    attempt integer,
    student_id uuid,
    offering_id uuid,
    task_id uuid,
    environment_key text,
    document_snapshot jsonb,
    test_config jsonb,
    environment_category text,
    environment_image_digest text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_submission_id uuid;
    v_attempt integer;
    v_test_run_id uuid;
    v_expired_node_key text;
begin
    if coalesce(auth.role(), '') <> 'service_role' then
        raise exception 'Executor service role required' using errcode = '42501';
    end if;
    if p_node_key !~ '^[a-z0-9._-]{2,100}$' then
        raise exception 'Invalid executor node' using errcode = '22023';
    end if;

    perform pg_catalog.pg_advisory_xact_lock(9342181, 1);

    for v_expired_node_key in
        update public.test_runs tr
        set status = 'system_failure'::public.test_status,
            completed_at = now(),
            public_result = '{"reason":"worker_lease_expired"}'::jsonb
        where tr.status = 'running'::public.test_status
          and tr.lease_expires_at < now()
        returning tr.worker_node_key
    loop
        update public.execution_nodes n
        set active_tests = greatest(n.active_tests - 1, 0),
            cpu_used = greatest(n.cpu_used - 0.5, 0),
            memory_used_mib = greatest(n.memory_used_mib - 512, 0),
            updated_at = now()
        where n.node_key = v_expired_node_key;
    end loop;

    update public.submission_snapshots s
    set status = case
        when (select coalesce(max(tr.attempt), 0) from public.test_runs tr where tr.submission_id = s.id) >= 3
            then 'system_failure'::public.submission_status
        else 'queued'::public.submission_status
    end
    where s.status = 'running'::public.submission_status
      and exists (
          select 1 from public.test_runs tr
          where tr.submission_id = s.id
            and tr.status = 'system_failure'::public.test_status
            and tr.completed_at > now() - interval '1 minute'
      );

    if not exists (
        select 1 from public.execution_nodes n
        where n.node_key = p_node_key
          and n.status = 'healthy'
          and n.last_heartbeat_at >= now() - interval '90 seconds'
          and n.cpu_capacity >= 4
          and n.memory_capacity_mib >= 8192
          and n.disk_capacity_mib >= 24576
          and n.security_attested
          and n.seccomp_profile_digest is not null
          and n.apparmor_profile_digest is not null
          and n.apparmor_profile_name = 'zentrix-executor'
          and n.rootless_runtime
          and n.network_isolation_verified
          and n.read_only_root_verified
          and n.no_host_mounts_verified
          and n.resource_limits_verified
          and n.hidden_test_isolation_verified
          and n.last_security_check_at >= now() - interval '24 hours'
          and n.last_security_check_at <= now()
    ) then
        raise exception 'Execution node is offline, stale, undersized, or unattested' using errcode = '55000';
    end if;

    if exists (
        select 1 from public.execution_nodes n
        where n.node_key = p_node_key
          and (n.active_tests >= 3
               or n.cpu_used + 0.5 > n.cpu_capacity - 1
               or n.memory_used_mib + 512 > n.memory_capacity_mib - 2048)
    ) then
        return;
    end if;

    if (select count(*) from public.test_runs tr where tr.status = 'running'::public.test_status) >= 3 then
        return;
    end if;

    select s.id,
           coalesce((select max(tr.attempt) from public.test_runs tr where tr.submission_id = s.id), 0) + 1
    into v_submission_id, v_attempt
    from public.submission_snapshots s
    join public.tasks t on t.id = s.task_id and t.environment_key = s.environment_key
    join public.class_course_offerings o on o.id = s.offering_id and o.status <> 'disabled'::public.offering_status
    join public.classes c on c.id = o.class_id and c.status <> 'disabled'
    join public.managed_environments e on e.environment_key = s.environment_key and e.status = 'active'
    where s.status = 'queued'::public.submission_status
      and t.kind = 'notebook'::public.task_kind
      and not exists (
          select 1 from public.test_runs tr
          where tr.submission_id = s.id
            and tr.status = 'running'::public.test_status
            and tr.lease_expires_at > now()
      )
      and coalesce((select max(tr.attempt) from public.test_runs tr where tr.submission_id = s.id), 0) < 3
    order by s.created_at, s.id
    limit 1
    for update of s skip locked;

    if v_submission_id is null then
        return;
    end if;

    insert into public.test_runs (submission_id, attempt, status, started_at, worker_node_key, lease_expires_at)
    values (v_submission_id, v_attempt, 'running'::public.test_status, now(), p_node_key, now() + interval '6 minutes')
    returning id into v_test_run_id;

    update public.submission_snapshots s
    set status = 'running'::public.submission_status
    where s.id = v_submission_id;
    update public.execution_nodes n
    set active_tests = n.active_tests + 1,
        cpu_used = n.cpu_used + 0.5,
        memory_used_mib = n.memory_used_mib + 512,
        updated_at = now()
    where n.node_key = p_node_key;

    return query
    select v_test_run_id, s.id, v_attempt, s.student_id, s.offering_id, s.task_id,
           s.environment_key, s.document_snapshot, t.test_config, e.category, e.image_digest
    from public.submission_snapshots s
    join public.tasks t on t.id = s.task_id and t.environment_key = s.environment_key
    join public.managed_environments e on e.environment_key = s.environment_key
    where s.id = v_submission_id;
end;
$$;

revoke all on function public.executor_claim_next_test(text) from public, anon, authenticated;
grant execute on function public.executor_claim_next_test(text) to service_role;
