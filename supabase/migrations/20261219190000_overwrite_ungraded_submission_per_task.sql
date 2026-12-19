-- Before a teacher grades a task, a student only keeps one live submission:
-- a newer submission overwrites the previous ungraded one in place instead of
-- creating another snapshot. Graded submissions (rows referenced by
-- grade_feedback) are historical records and are never overwritten, so a
-- revised answer after feedback still starts a new submission.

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
set search_path to ''
as $function$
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

    -- Serialize submissions per student and task so concurrent requests cannot
    -- both overwrite the same ungraded snapshot.
    perform pg_catalog.pg_advisory_xact_lock(
        18273645,
        pg_catalog.hashtext(p_student_id::text || ':' || p_task_id::text)
    );

    -- Replaying the same idempotency key must not requeue the snapshot.
    select s.id into v_submission_id
    from public.submission_snapshots s
    where s.student_id = p_student_id
      and s.task_id = p_task_id
      and s.idempotency_key = p_idempotency_key;
    if v_submission_id is not null then
        return v_submission_id;
    end if;

    -- Overwrite the newest ungraded snapshot of this task in place; the partial
    -- unique index still blocks a second submit while one is queued or running.
    select s.id into v_submission_id
    from public.submission_snapshots s
    where s.student_id = p_student_id
      and s.offering_id = p_offering_id
      and s.task_id = p_task_id
      and s.status in ('completed'::public.submission_status, 'system_failure'::public.submission_status)
      and not exists (select 1 from public.grade_feedback g where g.submission_id = s.id)
      and not exists (
          select 1 from public.test_runs tr
          where tr.submission_id = s.id and tr.status in ('queued'::public.test_status, 'running'::public.test_status)
      )
    order by s.created_at desc, s.id desc
    limit 1
    for update;

    if v_submission_id is not null then
        -- Test results of the replaced draft no longer describe the submission.
        delete from public.test_runs tr where tr.submission_id = v_submission_id;

        update public.submission_snapshots s
        set document_snapshot = p_document_snapshot,
            environment_key = v_environment_key,
            idempotency_key = p_idempotency_key,
            status = 'queued'::public.submission_status,
            created_at = now()
        where s.id = v_submission_id;

        -- Drop older ungraded duplicates left over from before this rule existed.
        delete from public.test_runs tr
        using public.submission_snapshots s
        where tr.submission_id = s.id
          and s.student_id = p_student_id
          and s.offering_id = p_offering_id
          and s.task_id = p_task_id
          and s.id <> v_submission_id
          and s.status in ('completed'::public.submission_status, 'system_failure'::public.submission_status)
          and not exists (select 1 from public.grade_feedback g where g.submission_id = s.id)
          and not exists (
              select 1 from public.test_runs live
              where live.submission_id = s.id and live.status in ('queued'::public.test_status, 'running'::public.test_status)
          );

        delete from public.submission_snapshots s
        where s.student_id = p_student_id
          and s.offering_id = p_offering_id
          and s.task_id = p_task_id
          and s.id <> v_submission_id
          and s.status in ('completed'::public.submission_status, 'system_failure'::public.submission_status)
          and not exists (select 1 from public.grade_feedback g where g.submission_id = s.id)
          and not exists (
              select 1 from public.test_runs live
              where live.submission_id = s.id and live.status in ('queued'::public.test_status, 'running'::public.test_status)
          );

        return v_submission_id;
    end if;

    insert into public.submission_snapshots (student_id, offering_id, task_id, idempotency_key, document_snapshot, environment_key)
    values (p_student_id, p_offering_id, p_task_id, p_idempotency_key, p_document_snapshot, v_environment_key)
    returning id into v_submission_id;
    return v_submission_id;
end;
$function$;

revoke all on function public.server_submit_notebook_snapshot(uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.server_submit_notebook_snapshot(uuid, uuid, uuid, uuid, jsonb) to service_role;

comment on table public.submission_snapshots is 'Submission snapshots: authenticated users receive INSERT and SELECT only. The server submission RPC overwrites an ungraded snapshot in place until a teacher grades it.';
