-- Remove the last pytest-only claim filter. The hidden-isolation predicate
-- already appears below and still requires the claiming node to be verified
-- when the task contains hidden pytest cases.

CREATE OR REPLACE FUNCTION public.executor_claim_next_test(p_node_key text)
 RETURNS TABLE(test_run_id uuid, submission_id uuid, attempt integer, student_id uuid, offering_id uuid, task_id uuid, environment_key text, document_snapshot jsonb, test_config jsonb, environment_category text, environment_image_digest text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$

