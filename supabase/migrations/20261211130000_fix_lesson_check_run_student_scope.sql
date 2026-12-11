-- Fix: server_request_lesson_check_run runs with the service role, so auth.uid()
-- is null and private.is_lesson_open() (which resolves the caller) always returns
-- false. Resolve lesson availability for the explicit student instead.

create or replace function private.is_lesson_open_for(p_student_id uuid, p_offering_id uuid, p_lesson_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.lessons l
        join public.course_versions v on v.id = l.course_version_id and v.status = 'published'::public.version_status
        join public.class_course_offerings o
          on o.course_version_id = v.id and o.id = p_offering_id and o.status = 'active'::public.offering_status
        join public.classes c on c.id = o.class_id and c.status = 'active'
        join public.profiles p
          on p.user_id = p_student_id
         and p.role = 'student'::public.app_role
         and p.status = 'active'::public.account_status
         and not p.must_change_password
        join public.class_memberships m
          on m.class_id = o.class_id and m.student_id = p.user_id and m.removed_at is null
        left join public.offering_lesson_rules r
          on r.offering_id = o.id and r.lesson_id = l.id
        where l.id = p_lesson_id
          and (coalesce(r.open_at_override, l.available_from) is null
               or coalesce(r.open_at_override, l.available_from) <= now())
          and (
              coalesce(r.prerequisites_waived, false)
              or not exists (
                  select 1
                  from public.lesson_prerequisites prerequisite
                  where prerequisite.lesson_id = l.id
                    and not exists (
                        select 1 from public.learning_records progress
                        where progress.student_id = p_student_id
                          and progress.offering_id = o.id
                          and progress.lesson_id = prerequisite.prerequisite_lesson_id
                          and progress.completed_at is not null
                    )
              )
          )
    );
$$;

revoke all on function private.is_lesson_open_for(uuid, uuid, uuid) from public, anon, authenticated;

create or replace function public.server_request_lesson_check_run(
    p_student_id uuid,
    p_offering_id uuid,
    p_check_id uuid,
    p_idempotency_key uuid,
    p_answers jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_version_id uuid;
    v_environment_key text;
    v_python_ids text[];
    v_submitted_ids text[];
    v_run_id uuid;
    v_in_flight integer;
begin
    if coalesce(auth.role(), '') <> 'service_role' then
        raise exception 'Server submission role required' using errcode = '42501';
    end if;
    if p_student_id is null or p_offering_id is null or p_check_id is null or p_idempotency_key is null
       or octet_length(p_answers::text) > 10485760 then
        raise exception 'Invalid programming answers' using errcode = '22023';
    end if;
    if jsonb_typeof(p_answers) is distinct from 'object'
       or (select count(*) from jsonb_object_keys(p_answers)) not between 1 and 5 then
        raise exception 'Invalid programming answers' using errcode = '22023';
    end if;
    if exists (
        select 1
        from jsonb_each(p_answers) as entry(key, value)
        where jsonb_typeof(entry.value) is distinct from 'string'
           or length(entry.value #>> '{}') > 524288
    ) then
        raise exception 'Invalid programming answer payload' using errcode = '22023';
    end if;

    select ver.id
    into v_version_id
    from public.class_course_offerings o
    join public.classes c on c.id = o.class_id and c.status = 'active'
    join public.course_versions ver on ver.id = o.course_version_id and ver.status = 'published'::public.version_status
    join public.profiles p on p.user_id = p_student_id
         and p.role = 'student'::public.app_role
         and p.status = 'active'::public.account_status
         and not p.must_change_password
    join public.class_memberships m on m.class_id = c.id and m.student_id = p.user_id and m.removed_at is null
    join public.lessons l on l.course_version_id = ver.id
    join public.lesson_checks chk on chk.lesson_id = l.id and chk.id = p_check_id
    where o.id = p_offering_id
      and o.status = 'active'::public.offering_status
      and (l.available_from is null or l.available_from <= now())
      and private.is_lesson_open_for(p_student_id, o.id, l.id);
    if v_version_id is null then
        raise exception 'Check is not available' using errcode = '42501';
    end if;

    select array_agg(q.id::text order by q.id::text)
    into v_python_ids
    from public.assessment_questions q
    where q.check_id = p_check_id and q.kind = 'python';
    if v_python_ids is null then
        raise exception 'Check has no programming questions' using errcode = '22023';
    end if;

    select array_agg(keys.key order by keys.key)
    into v_submitted_ids
    from jsonb_object_keys(p_answers) as keys(key);
    if v_submitted_ids is distinct from v_python_ids then
        raise exception 'Programming answers do not match the check' using errcode = '22023';
    end if;

    if exists (
        select 1
        from public.assessment_questions q
        where q.check_id = p_check_id
          and q.kind = 'python'
          and (
              jsonb_typeof(q.test_config) is distinct from 'object'
              or coalesce(q.test_config ->> 'mode', '') not in ('io', 'pytest')
              or jsonb_typeof(q.test_config -> 'tests') is distinct from 'array'
              or jsonb_array_length(q.test_config -> 'tests') not between 1 and 100
          )
    ) then
        raise exception 'Programming question test configuration is invalid' using errcode = '55000';
    end if;

    if exists (
        select 1
        from public.assessment_questions q
        where q.check_id = p_check_id
          and q.kind = 'python'
          and private.task_requires_hidden_isolation(q.test_config)
    ) and not exists (
        select 1 from public.execution_nodes n
        where n.status = 'healthy'
          and n.last_heartbeat_at between now() - interval '90 seconds' and now()
          and n.security_attested
          and n.hidden_test_isolation_verified
          and n.last_security_check_at between now() - interval '24 hours' and now()
    ) then
        raise exception 'Hidden pytest isolation is not verified on any execution node' using errcode = '55000';
    end if;

    v_environment_key := private.lesson_check_environment_key(v_version_id);
    if v_environment_key is null then
        raise exception 'No execution environment is available' using errcode = '55000';
    end if;
    if not exists (
        select 1 from public.managed_environments e
        where e.environment_key = v_environment_key and e.status = 'active'
    ) then
        raise exception 'Lesson check environment is not active' using errcode = '55000';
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

    if private.running_job_count() >= private.job_limit() then
        raise exception 'Execution queue is full' using errcode = '55000';
    end if;

    select count(*)::integer
    into v_in_flight
    from public.lesson_check_runs r
    where r.student_id = p_student_id
      and r.status in ('queued'::public.run_status, 'running'::public.run_status);
    if v_in_flight >= 2 then
        raise exception 'Too many pending programming checks' using errcode = '55000';
    end if;

    insert into public.lesson_check_runs (
        student_id, offering_id, check_id, environment_key, idempotency_key, answers
    )
    values (p_student_id, p_offering_id, p_check_id, v_environment_key, p_idempotency_key, p_answers)
    on conflict (student_id, idempotency_key) do nothing
    returning id into v_run_id;

    if v_run_id is null then
        select r.id
        into v_run_id
        from public.lesson_check_runs r
        where r.student_id = p_student_id and r.idempotency_key = p_idempotency_key;
    end if;

    return v_run_id;
end;
$$;

revoke all on function public.server_request_lesson_check_run(uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.server_request_lesson_check_run(uuid, uuid, uuid, uuid, jsonb) to service_role;
