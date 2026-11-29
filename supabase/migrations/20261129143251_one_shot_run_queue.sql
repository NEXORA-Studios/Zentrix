-- One-shot Notebook run queue.
--
-- Runs share the same concurrency ceiling as automated tests: both are
-- "jobs" and execution.concurrent_job_limit caps their sum. Tests keep their
-- own sub-cap of 3. A run is a single short-lived sandbox (256 MiB / 0.25 vCPU
-- / 60s) that returns bounded cell output and is destroyed immediately; it
-- never keeps a kernel alive between requests.

create type public.run_status as enum ('queued', 'running', 'completed', 'failed', 'timeout', 'resource_limit', 'system_failure');

alter table public.execution_nodes
    add column active_runs integer not null default 0,
    drop constraint execution_nodes_check,
    add constraint execution_nodes_check check (
        cpu_capacity >= 0 and cpu_used >= 0 and memory_capacity_mib >= 0 and memory_used_mib >= 0
        and disk_capacity_mib >= 0 and active_sessions >= 0 and active_tests >= 0 and active_runs >= 0
    );

create table public.execution_runs (
    id uuid primary key default gen_random_uuid(),
    student_id uuid not null references public.profiles (user_id) on delete restrict,
    offering_id uuid not null references public.class_course_offerings (id) on delete restrict,
    task_id uuid not null references public.tasks (id) on delete restrict,
    environment_key text not null references public.managed_environments (environment_key) on delete restrict,
    idempotency_key uuid not null,
    cell_index integer check (cell_index is null or cell_index between 0 and 1000),
    document jsonb not null,
    status public.run_status not null default 'queued',
    result jsonb,
    worker_node_key text references public.execution_nodes (node_key) on delete restrict,
    lease_expires_at timestamptz,
    created_at timestamptz not null default now(),
    started_at timestamptz,
    completed_at timestamptz,
    unique (student_id, idempotency_key),
    check (octet_length(document::text) <= 10485760),
    check (result is null or octet_length(result::text) <= 65536)
);

create index execution_runs_queue_idx on public.execution_runs (created_at, id)
where status = 'queued'::public.run_status;

create index execution_runs_lease_idx on public.execution_runs (lease_expires_at)
where status = 'running'::public.run_status;

create index execution_runs_student_idx on public.execution_runs (student_id, created_at desc);

alter table public.execution_runs enable row level security;
revoke all on public.execution_runs from anon, authenticated;
grant select on public.execution_runs to authenticated;
grant select, insert, update on public.execution_runs to service_role;

create policy execution_runs_read_owner on public.execution_runs
for select to authenticated
using (student_id = (select auth.uid()));

create or replace function private.job_limit()
returns integer
language sql
stable
set search_path = ''
as $$
    select least(
        greatest(
            coalesce(
                (select (s.setting_value ->> 'value')::integer
                 from public.runtime_settings s
                 where s.setting_key = 'execution.concurrent_job_limit'),
                8
            ),
            1
        ),
        8
    );
$$;

create or replace function private.running_job_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
    select (select count(*)::integer from public.test_runs tr where tr.status = 'running'::public.test_status)
         + (select count(*)::integer from public.execution_runs r where r.status = 'running'::public.run_status);
$$;

revoke all on function private.job_limit() from public, anon, authenticated;
revoke all on function private.running_job_count() from public, anon, authenticated;

create function public.server_request_notebook_run(
    p_student_id uuid,
    p_offering_id uuid,
    p_task_id uuid,
    p_idempotency_key uuid,
    p_document jsonb,
    p_cell_index integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_environment_key text;
    v_run_id uuid;
    v_active integer;
begin
    if coalesce(auth.role(), '') <> 'service_role' then
        raise exception 'Server run role required' using errcode = '42501';
    end if;
    if p_student_id is null or p_offering_id is null or p_task_id is null or p_idempotency_key is null
       or jsonb_typeof(p_document) is distinct from 'object'
       or octet_length(p_document::text) > 10485760
       or (p_cell_index is not null and p_cell_index not between 0 and 1000) then
        raise exception 'Invalid notebook run request' using errcode = '22023';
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
        raise exception 'Student, task, class arrangement, or run window is unavailable' using errcode = '42501';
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

    select id into v_run_id
    from public.execution_runs
    where student_id = p_student_id and idempotency_key = p_idempotency_key;
    if v_run_id is not null then
        return v_run_id;
    end if;

    select count(*)::integer into v_active
    from public.execution_runs
    where student_id = p_student_id
      and status in ('queued'::public.run_status, 'running'::public.run_status);
    if v_active >= 2 then
        raise exception 'The learner already has two runs in flight' using errcode = '55000';
    end if;

    insert into public.execution_runs (student_id, offering_id, task_id, environment_key, idempotency_key, document, cell_index)
    values (p_student_id, p_offering_id, p_task_id, v_environment_key, p_idempotency_key, p_document, p_cell_index)
    returning id into v_run_id;
    return v_run_id;
end;
$$;

revoke all on function public.server_request_notebook_run(uuid, uuid, uuid, uuid, jsonb, integer) from public, anon, authenticated;
grant execute on function public.server_request_notebook_run(uuid, uuid, uuid, uuid, jsonb, integer) to service_role;

create function public.executor_claim_next_run(p_node_key text)
returns table (
    run_id uuid,
    student_id uuid,
    offering_id uuid,
    task_id uuid,
    environment_key text,
    document jsonb,
    cell_index integer,
    environment_image_digest text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_run_id uuid;
    v_expired_node_key text;
    v_expired_run_node text;
begin
    if coalesce(auth.role(), '') <> 'service_role' then
        raise exception 'Executor service role required' using errcode = '42501';
    end if;
    if p_node_key !~ '^[a-z0-9._-]{2,100}$' then
        raise exception 'Invalid executor node' using errcode = '22023';
    end if;

    perform pg_catalog.pg_advisory_xact_lock(9342181, 2);

    for v_expired_run_node in
        update public.execution_runs r
        set status = 'system_failure'::public.run_status,
            result = '{"reason":"worker_lease_expired"}'::jsonb,
            completed_at = now(),
            lease_expires_at = null
        where r.status = 'running'::public.run_status
          and r.lease_expires_at < now()
        returning r.worker_node_key
    loop
        update public.execution_nodes n
        set active_runs = greatest(n.active_runs - 1, 0),
            cpu_used = greatest(n.cpu_used - 0.25, 0),
            memory_used_mib = greatest(n.memory_used_mib - 256, 0),
            updated_at = now()
        where n.node_key = v_expired_run_node;
    end loop;

    for v_expired_node_key in
        update public.test_runs tr
        set status = 'system_failure'::public.test_status,
            completed_at = now(),
            public_result = '{"reason":"worker_lease_expired"}'::jsonb,
            lease_expires_at = null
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

    if private.running_job_count() >= private.job_limit() then
        return;
    end if;

    if exists (
        select 1 from public.execution_nodes n
        where n.node_key = p_node_key
          and (n.cpu_used + 0.25 > n.cpu_capacity - 1
               or n.memory_used_mib + 256 > n.memory_capacity_mib - 2048)
    ) then
        return;
    end if;

    select r.id into v_run_id
    from public.execution_runs r
    join public.tasks t on t.id = r.task_id and t.environment_key = r.environment_key
    join public.class_course_offerings o on o.id = r.offering_id and o.status <> 'disabled'::public.offering_status
    join public.classes c on c.id = o.class_id and c.status <> 'disabled'
    join public.managed_environments e on e.environment_key = r.environment_key and e.status = 'active'
    where r.status = 'queued'::public.run_status
      and t.kind = 'notebook'::public.task_kind
    order by r.created_at, r.id
    limit 1
    for update of r skip locked;

    if v_run_id is null then
        return;
    end if;

    update public.execution_runs r
    set status = 'running'::public.run_status,
        worker_node_key = p_node_key,
        started_at = now(),
        lease_expires_at = now() + interval '2 minutes'
    where r.id = v_run_id;

    update public.execution_nodes n
    set active_runs = n.active_runs + 1,
        cpu_used = n.cpu_used + 0.25,
        memory_used_mib = n.memory_used_mib + 256,
        updated_at = now()
    where n.node_key = p_node_key;

    return query
    select r.id, r.student_id, r.offering_id, r.task_id, r.environment_key, r.document, r.cell_index, e.image_digest
    from public.execution_runs r
    join public.managed_environments e on e.environment_key = r.environment_key
    where r.id = v_run_id;
end;
$$;

revoke all on function public.executor_claim_next_run(text) from public, anon, authenticated;
grant execute on function public.executor_claim_next_run(text) to service_role;

create function public.executor_finish_run(
    p_node_key text,
    p_run_id uuid,
    p_status public.run_status,
    p_result jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_student_id uuid;
    v_total_bytes integer;
begin
    if coalesce(auth.role(), '') <> 'service_role' then
        raise exception 'Executor service role required' using errcode = '42501';
    end if;
    if p_status not in ('completed'::public.run_status, 'failed'::public.run_status, 'timeout'::public.run_status,
                        'resource_limit'::public.run_status, 'system_failure'::public.run_status)
       or jsonb_typeof(p_result) is distinct from 'object'
       or octet_length(p_result::text) > 65536 then
        raise exception 'Invalid run result' using errcode = '22023';
    end if;

    if p_status in ('timeout'::public.run_status, 'resource_limit'::public.run_status, 'system_failure'::public.run_status) then
        if (select count(*) from jsonb_object_keys(p_result)) <> 1
           or jsonb_typeof(p_result -> 'reason') is distinct from 'string'
           or (p_result ->> 'reason') not in ('test_time_limit', 'output_limit', 'container_memory_limit',
                                              'container_cleanup_failed', 'worker_shutdown', 'runner_process_failed',
                                              'sandbox_start_failed', 'invalid_runner_result',
                                              'verified_image_unavailable', 'worker_lease_expired') then
            raise exception 'Invalid run failure result' using errcode = '22023';
        end if;
    else
        if (select count(*) from jsonb_object_keys(p_result)) <> 1
           or jsonb_typeof(p_result -> 'outputs') is distinct from 'array'
           or jsonb_array_length(p_result -> 'outputs') > 100
           or exists (
               select 1 from jsonb_array_elements(p_result -> 'outputs') as cell(value)
               where jsonb_typeof(cell.value) <> 'object'
                  or (select count(*) from jsonb_object_keys(cell.value)) <> 4
                  or jsonb_typeof(cell.value -> 'index') is distinct from 'number'
                  or (cell.value ->> 'index')::numeric not between 0 and 1000
                  or (cell.value ->> 'index')::numeric <> trunc((cell.value ->> 'index')::numeric)
                  or jsonb_typeof(cell.value -> 'stdout') is distinct from 'string'
                  or jsonb_typeof(cell.value -> 'stderr') is distinct from 'string'
                  or jsonb_typeof(cell.value -> 'failed') is distinct from 'boolean'
           ) then
            raise exception 'Invalid run output payload' using errcode = '22023';
        end if;
        select coalesce(sum(length(cell.value ->> 'stdout') + length(cell.value ->> 'stderr')), 0)
        into v_total_bytes
        from jsonb_array_elements(p_result -> 'outputs') as cell(value);
        if v_total_bytes > 32768 then
            raise exception 'Run output exceeds the public limit' using errcode = '22023';
        end if;
    end if;

    update public.execution_runs r
    set status = p_status,
        result = p_result,
        completed_at = now(),
        lease_expires_at = null
    where r.id = p_run_id
      and r.worker_node_key = p_node_key
      and r.status = 'running'::public.run_status
      and r.lease_expires_at > now()
    returning r.student_id into v_student_id;
    if v_student_id is null then
        raise exception 'Run lease is no longer active' using errcode = '55000';
    end if;

    update public.execution_nodes n
    set active_runs = greatest(n.active_runs - 1, 0),
        cpu_used = greatest(n.cpu_used - 0.25, 0),
        memory_used_mib = greatest(n.memory_used_mib - 256, 0),
        updated_at = now()
    where n.node_key = p_node_key;
end;
$$;

revoke all on function public.executor_finish_run(text, uuid, public.run_status, jsonb) from public, anon, authenticated;
grant execute on function public.executor_finish_run(text, uuid, public.run_status, jsonb) to service_role;

-- The test queue now respects the shared ceiling and releases expired run slots
-- through the same advisory lock, so runs and tests cannot both slip past it.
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
    v_expired_run_node text;
begin
    if coalesce(auth.role(), '') <> 'service_role' then
        raise exception 'Executor service role required' using errcode = '42501';
    end if;
    if p_node_key !~ '^[a-z0-9._-]{2,100}$' then
        raise exception 'Invalid executor node' using errcode = '22023';
    end if;

    perform pg_catalog.pg_advisory_xact_lock(9342181, 2);

    for v_expired_run_node in
        update public.execution_runs r
        set status = 'system_failure'::public.run_status,
            result = '{"reason":"worker_lease_expired"}'::jsonb,
            completed_at = now(),
            lease_expires_at = null
        where r.status = 'running'::public.run_status
          and r.lease_expires_at < now()
        returning r.worker_node_key
    loop
        update public.execution_nodes n
        set active_runs = greatest(n.active_runs - 1, 0),
            cpu_used = greatest(n.cpu_used - 0.25, 0),
            memory_used_mib = greatest(n.memory_used_mib - 256, 0),
            updated_at = now()
        where n.node_key = v_expired_run_node;
    end loop;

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

    if private.running_job_count() >= private.job_limit() then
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
