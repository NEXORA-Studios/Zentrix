alter table public.notebook_workspaces
    add constraint notebook_workspace_document_size check (octet_length(document::text) <= 10485760);
alter table public.submission_snapshots
    add constraint submission_snapshot_document_size check (octet_length(document_snapshot::text) <= 10485760);
alter table public.test_runs
    add column worker_node_key text references public.execution_nodes(node_key) on delete restrict,
    add column lease_expires_at timestamptz;

alter table public.execution_nodes
    add column security_attested boolean not null default false,
    add column seccomp_profile_digest text,
    add column apparmor_profile_digest text,
    add column apparmor_profile_name text,
    add column rootless_runtime boolean not null default false,
    add column network_isolation_verified boolean not null default false,
    add column read_only_root_verified boolean not null default false,
    add column no_host_mounts_verified boolean not null default false,
    add column resource_limits_verified boolean not null default false,
    add column hidden_test_isolation_verified boolean not null default false,
    add column last_security_check_at timestamptz,
    add constraint execution_nodes_seccomp_digest_check check (seccomp_profile_digest is null or seccomp_profile_digest ~ '^sha256:[0-9a-f]{64}$'),
    add constraint execution_nodes_apparmor_digest_check check (apparmor_profile_digest is null or apparmor_profile_digest ~ '^sha256:[0-9a-f]{64}$');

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
                and n.cpu_capacity >= 16
                and n.memory_capacity_mib >= 32768
                and n.disk_capacity_mib >= 102400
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
grant select (environment_key) on public.tasks to authenticated;

revoke insert on public.submission_snapshots from authenticated;
drop policy submissions_insert_owner on public.submission_snapshots;

create function public.server_submit_notebook_snapshot(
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
          and n.cpu_capacity >= 16
          and n.memory_capacity_mib >= 32768
          and n.disk_capacity_mib >= 102400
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


create or replace function public.admin_set_offering_status(p_offering_id uuid, p_status public.offering_status, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_class_id uuid;
    v_node_key text;
    v_canceled_tests integer := 0;
    v_canceled_submissions integer := 0;
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_status not in ('active'::public.offering_status, 'disabled'::public.offering_status) or length(trim(coalesce(p_reason, ''))) = 0 then
        raise exception 'A reason and a supported offering status are required' using errcode = '22023';
    end if;
    update public.class_course_offerings set status = p_status where id = p_offering_id returning class_id into v_class_id;
    if v_class_id is null then
        raise exception 'Course arrangement not found' using errcode = 'P0002';
    end if;

    if p_status = 'disabled'::public.offering_status then
        for v_node_key in
            update public.test_runs tr
            set status = 'system_failure'::public.test_status,
                score = null,
                public_result = '{"reason":"offering_emergency_disabled"}'::jsonb,
                completed_at = now(),
                lease_expires_at = null
            where tr.status = 'running'::public.test_status
              and exists (
                  select 1 from public.submission_snapshots s
                  where s.id = tr.submission_id and s.offering_id = p_offering_id
              )
            returning tr.worker_node_key
        loop
            update public.execution_nodes n
            set active_tests = greatest(n.active_tests - 1, 0),
                cpu_used = greatest(n.cpu_used - 0.5, 0),
                memory_used_mib = greatest(n.memory_used_mib - 512, 0),
                updated_at = now()
            where n.node_key = v_node_key;
            v_canceled_tests := v_canceled_tests + 1;
        end loop;

        update public.submission_snapshots s
        set status = 'queued'::public.submission_status
        where s.offering_id = p_offering_id
          and s.status = 'running'::public.submission_status;
        get diagnostics v_canceled_submissions = row_count;
    end if;

    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values ((select auth.uid()), case when p_status = 'disabled'::public.offering_status then 'offering_disabled' else 'offering_restored' end,
        'class_course_offering', p_offering_id::text, 'success', p_reason,
        jsonb_build_object('class_id', v_class_id, 'canceled_tests', v_canceled_tests, 'canceled_submissions', v_canceled_submissions));
end;
$$;

create index test_runs_active_lease_idx on public.test_runs (lease_expires_at)
where status = 'running'::public.test_status;

create function public.executor_heartbeat_node(
    p_node_key text,
    p_display_name text,
    p_cpu_capacity numeric,
    p_memory_capacity_mib integer,
    p_disk_capacity_mib integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if coalesce(auth.role(), '') <> 'service_role' then
        raise exception 'Executor service role required' using errcode = '42501';
    end if;
    if p_node_key !~ '^[a-z0-9._-]{2,100}$'
       or length(trim(p_display_name)) not between 1 and 160
       or p_cpu_capacity < 0 or p_memory_capacity_mib < 0 or p_disk_capacity_mib < 0 then
        raise exception 'Invalid execution node heartbeat' using errcode = '22023';
    end if;

    insert into public.execution_nodes (node_key, display_name, status, cpu_capacity, memory_capacity_mib, disk_capacity_mib, last_heartbeat_at, updated_at)
    values (p_node_key, trim(p_display_name), 'healthy', p_cpu_capacity, p_memory_capacity_mib, p_disk_capacity_mib, now(), now())
    on conflict (node_key) do update set
        display_name = excluded.display_name,
        status = case when public.execution_nodes.status in ('offline', 'degraded') then public.execution_nodes.status else 'healthy' end,
        cpu_capacity = excluded.cpu_capacity,
        memory_capacity_mib = excluded.memory_capacity_mib,
        disk_capacity_mib = excluded.disk_capacity_mib,
        last_heartbeat_at = now(),
        updated_at = now();
end;
$$;

revoke all on function public.executor_heartbeat_node(text, text, numeric, integer, integer) from public, anon, authenticated;
grant execute on function public.executor_heartbeat_node(text, text, numeric, integer, integer) to service_role;

create function public.executor_test_lease_active(p_node_key text, p_test_run_id uuid)
returns boolean
language plpgsql
security definer
stable
set search_path = ''
as $$
begin
    if coalesce(auth.role(), '') <> 'service_role' then
        raise exception 'Executor service role required' using errcode = '42501';
    end if;
    return exists (
        select 1 from public.test_runs tr
        where tr.id = p_test_run_id
          and tr.worker_node_key = p_node_key
          and tr.status = 'running'::public.test_status
          and tr.lease_expires_at > now()
    );
end;
$$;

revoke all on function public.executor_test_lease_active(text, uuid) from public, anon, authenticated;
grant execute on function public.executor_test_lease_active(text, uuid) to service_role;

create function public.executor_claim_next_test(p_node_key text)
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
          and n.cpu_capacity >= 16
          and n.memory_capacity_mib >= 32768
          and n.disk_capacity_mib >= 102400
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
               or n.cpu_used + 0.5 > n.cpu_capacity - 4
               or n.memory_used_mib + 512 > n.memory_capacity_mib - 8192)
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

create function public.executor_finish_test(
    p_node_key text,
    p_test_run_id uuid,
    p_status public.test_status,
    p_score numeric,
    p_public_result jsonb
)
returns public.submission_status
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_submission_id uuid;
    v_attempt integer;
    v_next_submission_status public.submission_status;
begin
    if coalesce(auth.role(), '') <> 'service_role' then
        raise exception 'Executor service role required' using errcode = '42501';
    end if;
    if p_status not in ('passed'::public.test_status, 'failed'::public.test_status, 'timeout'::public.test_status,
                        'resource_limit'::public.test_status, 'system_failure'::public.test_status)
       or jsonb_typeof(p_public_result) is distinct from 'object'
       or octet_length(p_public_result::text) > 65536
       or p_public_result::text ~* '"[^"]*(test_config|hidden_test|expectedoutput|reference_code)[^"]*"[[:space:]]*:'
       or (case
           when p_status = 'system_failure'::public.test_status then
               p_score is not null
               or (select count(*) from jsonb_object_keys(p_public_result)) <> 1
               or p_public_result ->> 'reason' not in ('container_cleanup_failed', 'worker_shutdown', 'runner_process_failed', 'sandbox_start_failed', 'invalid_runner_result', 'verified_image_unavailable', 'offering_emergency_disabled', 'worker_lease_expired')
           when p_status = 'timeout'::public.test_status then
               p_score is distinct from 0::numeric
               or (select count(*) from jsonb_object_keys(p_public_result)) <> 1
               or p_public_result ->> 'reason' <> 'test_time_limit'
           when p_status = 'resource_limit'::public.test_status then
               p_score is distinct from 0::numeric
               or (select count(*) from jsonb_object_keys(p_public_result)) <> 1
               or p_public_result ->> 'reason' not in ('output_limit', 'container_memory_limit')
           else
               p_score is null
               or p_score not between 0 and 100
               or (select count(*) from jsonb_object_keys(p_public_result)) <> 1
               or (case
                   when jsonb_typeof(p_public_result -> 'public_tests') is distinct from 'array' then true
                   when jsonb_array_length(p_public_result -> 'public_tests') > 100 then true
                   else exists (
                       select 1 from jsonb_array_elements(p_public_result -> 'public_tests') as public_test(value)
                       where jsonb_typeof(public_test.value) <> 'object'
                          or (select count(*) from jsonb_object_keys(public_test.value)) <> 2
                          or jsonb_typeof(public_test.value -> 'name') is distinct from 'string'
                          or length(public_test.value ->> 'name') not between 1 and 80
                          or jsonb_typeof(public_test.value -> 'passed') is distinct from 'boolean'
                   )
               end)
       end) then
        raise exception 'Invalid public test result' using errcode = '22023';
    end if;

    update public.test_runs tr
    set status = p_status,
        score = p_score,
        public_result = p_public_result,
        completed_at = now(),
        lease_expires_at = null
    where tr.id = p_test_run_id
      and tr.worker_node_key = p_node_key
      and tr.status = 'running'::public.test_status
      and tr.lease_expires_at > now()
    returning tr.submission_id, tr.attempt into v_submission_id, v_attempt;
    if v_submission_id is null then
        raise exception 'Test lease is no longer active' using errcode = '55000';
    end if;
    update public.execution_nodes n
    set active_tests = greatest(n.active_tests - 1, 0),
        cpu_used = greatest(n.cpu_used - 0.5, 0),
        memory_used_mib = greatest(n.memory_used_mib - 512, 0),
        updated_at = now()
    where n.node_key = p_node_key;

    if p_status = 'system_failure'::public.test_status and v_attempt < 3 then
        v_next_submission_status := 'queued'::public.submission_status;
    elsif p_status = 'system_failure'::public.test_status then
        v_next_submission_status := 'system_failure'::public.submission_status;
    else
        v_next_submission_status := 'completed'::public.submission_status;
    end if;

    update public.submission_snapshots s
    set status = v_next_submission_status
    where s.id = v_submission_id and s.status = 'running'::public.submission_status;

    return v_next_submission_status;
end;
$$;

revoke all on function public.executor_claim_next_test(text) from public, anon, authenticated;
revoke all on function public.executor_finish_test(text, uuid, public.test_status, numeric, jsonb) from public, anon, authenticated;
grant execute on function public.executor_claim_next_test(text) to service_role;
grant execute on function public.executor_finish_test(text, uuid, public.test_status, numeric, jsonb) to service_role;
