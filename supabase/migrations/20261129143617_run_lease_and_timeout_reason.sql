-- Lease polling for one-shot runs, plus a run-specific timeout reason.
--
-- executor_finish_run only accepts fixed reason codes; shorter runs time out
-- with 60s rather than the 300s used for tests, so the reason they report is
-- named explicitly instead of reusing the test reason.

create or replace function public.executor_run_lease_active(p_node_key text, p_run_id uuid)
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
        select 1 from public.execution_runs r
        where r.id = p_run_id
          and r.worker_node_key = p_node_key
          and r.status = 'running'::public.run_status
          and r.lease_expires_at > now()
    );
end;
$$;

revoke all on function public.executor_run_lease_active(text, uuid) from public, anon, authenticated;
grant execute on function public.executor_run_lease_active(text, uuid) to service_role;

create or replace function public.executor_finish_run(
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
                                              'sandbox_start_failed', 'invalid_runner_result', 'run_time_limit',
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
