-- Executor attestation and shared admission.
--
-- 1. Nodes can only mark themselves attested by reporting measured checks; the
--    RPC refuses partial results and never sets hidden_test_isolation_verified.
-- 2. hidden_test_isolation_verified stops being a blanket requirement. Hidden
--    pytest source can be read by learner code in the same container, so tasks
--    that contain hidden pytest cases still require that attestation, while
--    hidden io cases are isolated by construction (each case runs in its own
--    process with only stdin/expected output held by the runner).
-- 3. execution.concurrent_job_limit becomes an enforced ceiling on running jobs
--    instead of a display-only value; automated tests keep their own cap of 3.

create or replace function private.task_requires_hidden_isolation(p_test_config jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
    select coalesce(p_test_config ->> 'mode', '') = 'pytest'
       and exists (
           select 1
           from jsonb_array_elements(
               case
                   when jsonb_typeof(p_test_config -> 'tests') = 'array' then p_test_config -> 'tests'
                   else '[]'::jsonb
               end
           ) as cases(value)
           where cases.value ->> 'visibility' = 'hidden'
       );
$$;

revoke all on function private.task_requires_hidden_isolation(jsonb) from public, anon, authenticated;

create or replace function public.executor_attest_node(
    p_node_key text,
    p_seccomp_profile_digest text,
    p_checks jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_required text[] := array[
        'rootless_runtime',
        'network_isolation',
        'read_only_root',
        'no_host_mounts',
        'resource_limits',
        'seccomp_enforced'
    ];
    v_name text;
begin
    if coalesce(auth.role(), '') <> 'service_role' then
        raise exception 'Executor service role required' using errcode = '42501';
    end if;
    if p_node_key !~ '^[a-z0-9._-]{2,100}$'
       or p_seccomp_profile_digest !~ '^sha256:[0-9a-f]{64}$'
       or jsonb_typeof(p_checks) is distinct from 'object' then
        raise exception 'Invalid node attestation payload' using errcode = '22023';
    end if;
    foreach v_name in array v_required loop
        if jsonb_typeof(p_checks -> v_name) is distinct from 'boolean' or (p_checks ->> v_name)::boolean is not true then
            raise exception 'Required isolation check % did not pass', v_name using errcode = '22023';
        end if;
    end loop;
    if exists (
        select 1 from jsonb_object_keys(p_checks) as keys(name)
        where keys.name <> all (v_required)
    ) then
        raise exception 'Unexpected isolation check reported' using errcode = '22023';
    end if;

    update public.execution_nodes n
    set security_attested = true,
        rootless_runtime = true,
        network_isolation_verified = true,
        read_only_root_verified = true,
        no_host_mounts_verified = true,
        resource_limits_verified = true,
        seccomp_profile_digest = p_seccomp_profile_digest,
        last_security_check_at = now(),
        updated_at = now()
    where n.node_key = p_node_key;
    if not found then
        raise exception 'Execution node is not registered' using errcode = 'P0002';
    end if;
end;
$$;

revoke all on function public.executor_attest_node(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.executor_attest_node(text, text, jsonb) to service_role;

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
                and n.memory_capacity_mib >= 7680
                and n.disk_capacity_mib >= 24576
                and n.security_attested
                and n.seccomp_profile_digest is not null
                and n.rootless_runtime
                and n.network_isolation_verified
                and n.read_only_root_verified
                and n.no_host_mounts_verified
                and n.resource_limits_verified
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
    v_test_config jsonb;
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

    select t.test_config into v_test_config from public.tasks t where t.id = p_task_id;
    if private.task_requires_hidden_isolation(v_test_config) and not exists (
        select 1 from public.execution_nodes n
        where n.status = 'healthy'
          and n.last_heartbeat_at between now() - interval '90 seconds' and now()
          and n.security_attested
          and n.hidden_test_isolation_verified
          and n.last_security_check_at between now() - interval '24 hours' and now()
    ) then
        raise exception 'Hidden pytest isolation is not verified on any execution node' using errcode = '55000';
    end if;
    if not exists (
        select 1 from public.execution_nodes n
        where n.status = 'healthy'
          and n.last_heartbeat_at between now() - interval '90 seconds' and now()
          and n.cpu_capacity >= 4
          and n.memory_capacity_mib >= 7680
          and n.disk_capacity_mib >= 24576
          and n.security_attested
          and n.seccomp_profile_digest is not null
          and n.rootless_runtime
          and n.network_isolation_verified
          and n.read_only_root_verified
          and n.no_host_mounts_verified
          and n.resource_limits_verified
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
    v_job_limit numeric;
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
          and n.memory_capacity_mib >= 7680
          and n.disk_capacity_mib >= 24576
          and n.security_attested
          and n.seccomp_profile_digest is not null
          and n.rootless_runtime
          and n.network_isolation_verified
          and n.read_only_root_verified
          and n.no_host_mounts_verified
          and n.resource_limits_verified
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

    select coalesce((select (s.setting_value ->> 'value')::numeric from public.runtime_settings s
                     where s.setting_key = 'execution.concurrent_job_limit'), 8)
    into v_job_limit;
    if v_job_limit is null or v_job_limit < 1 then
        v_job_limit := 8;
    end if;
    if v_job_limit > 8 then
        v_job_limit := 8;
    end if;

    if (select count(*) from public.test_runs tr where tr.status = 'running'::public.test_status) >= v_job_limit then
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
      and (
          (select n.hidden_test_isolation_verified from public.execution_nodes n where n.node_key = p_node_key)
          or not private.task_requires_hidden_isolation(t.test_config)
      )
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
