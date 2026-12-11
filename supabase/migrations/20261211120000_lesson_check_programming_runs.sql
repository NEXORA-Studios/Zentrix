-- Lesson-check programming questions run on the isolated executor.
--
-- Until now submit_lesson_check refused any check that contained a python
-- question (0A000) because there was no queue or scoring path for it. This
-- migration adds a dedicated run queue keyed to a lesson check, plus scoring:
--
--   student -> server_request_lesson_check_run (service role) -> lesson_check_runs
--   executor -> executor_claim_next_check / executor_finish_check
--   student -> submit_lesson_check(..., p_run_id) combines objective points
--              with per-question python scores and records the attempt.
--
-- Runs reuse the existing "test" sandbox profile (512 MiB / 0.5 vCPU) and count
-- toward the shared execution ceiling. The environment is resolved from the
-- course version's first Notebook task, falling back to the newest active
-- managed environment.

create table public.lesson_check_runs (
    id uuid primary key default gen_random_uuid(),
    student_id uuid not null references public.profiles (user_id) on delete restrict,
    offering_id uuid not null references public.class_course_offerings (id) on delete restrict,
    check_id uuid not null references public.lesson_checks (id) on delete restrict,
    environment_key text not null references public.managed_environments (environment_key) on delete restrict,
    idempotency_key uuid not null,
    answers jsonb not null check (jsonb_typeof(answers) = 'object'),
    status public.run_status not null default 'queued',
    result jsonb,
    worker_node_key text references public.execution_nodes (node_key) on delete restrict,
    lease_expires_at timestamptz,
    created_at timestamptz not null default now(),
    started_at timestamptz,
    completed_at timestamptz,
    unique (student_id, idempotency_key),
    check (octet_length(answers::text) <= 10485760),
    check (result is null or octet_length(result::text) <= 65536)
);

create index check_runs_student_offering_idx
    on public.lesson_check_runs (student_id, offering_id, created_at desc);
create index check_runs_queued_idx
    on public.lesson_check_runs (created_at)
    where status = 'queued'::public.run_status;

alter table public.lesson_check_runs enable row level security;

create policy check_runs_read_owner on public.lesson_check_runs
for select to authenticated
using (student_id = (select auth.uid()));

revoke all on public.lesson_check_runs from public, anon, authenticated;
grant select on public.lesson_check_runs to authenticated;

-- 课程版本的执行环境：优先沿用该版本第一个 Notebook 实训的环境。
create or replace function private.lesson_check_environment_key(p_version_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
    select coalesce(
        (select t.environment_key
         from public.tasks t
         where t.course_version_id = p_version_id
           and t.environment_key is not null
         order by t.position, t.created_at
         limit 1),
        (select e.environment_key
         from public.managed_environments e
         where e.status = 'active'
         order by e.created_at desc, e.environment_key
         limit 1)
    );
$$;

revoke all on function private.lesson_check_environment_key(uuid) from public, anon, authenticated;

-- Shared admission ceiling now includes programming-check runs.
create or replace function private.running_job_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
    select (select count(*)::integer from public.test_runs tr where tr.status = 'running'::public.test_status)
         + (select count(*)::integer from public.execution_runs r where r.status = 'running'::public.run_status)
         + (select count(*)::integer from public.lesson_check_runs cr where cr.status = 'running'::public.run_status);
$$;

revoke all on function private.running_job_count() from public, anon, authenticated;

create function public.server_request_lesson_check_run(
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
      and private.is_lesson_open(o.id, l.id);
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

create function public.executor_claim_next_check(p_node_key text)
returns table (
    check_run_id uuid,
    student_id uuid,
    offering_id uuid,
    check_id uuid,
    environment_key text,
    answers jsonb,
    questions jsonb,
    environment_image_digest text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_run_id uuid;
    v_expired_node_key text;
begin
    if coalesce(auth.role(), '') <> 'service_role' then
        raise exception 'Executor service role required' using errcode = '42501';
    end if;
    if p_node_key !~ '^[a-z0-9._-]{2,100}$' then
        raise exception 'Invalid executor node' using errcode = '22023';
    end if;

    perform pg_catalog.pg_advisory_xact_lock(9342181, 2);

    for v_expired_node_key in
        update public.lesson_check_runs cr
        set status = 'system_failure'::public.run_status,
            result = '{"reason":"worker_lease_expired"}'::jsonb,
            completed_at = now(),
            lease_expires_at = null
        where cr.status = 'running'::public.run_status
          and cr.lease_expires_at < now()
        returning cr.worker_node_key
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

    select cr.id
    into v_run_id
    from public.lesson_check_runs cr
    join public.lesson_checks c on c.id = cr.check_id
    join public.class_course_offerings o on o.id = cr.offering_id and o.status <> 'disabled'::public.offering_status
    join public.classes cl on cl.id = o.class_id and cl.status <> 'disabled'
    join public.managed_environments e on e.environment_key = cr.environment_key and e.status = 'active'
    where cr.status = 'queued'::public.run_status
    order by cr.created_at, cr.id
    limit 1
    for update of cr skip locked;

    if v_run_id is null then
        return;
    end if;

    update public.lesson_check_runs cr
    set status = 'running'::public.run_status,
        worker_node_key = p_node_key,
        started_at = now(),
        lease_expires_at = now() + interval '25 minutes'
    where cr.id = v_run_id;

    update public.execution_nodes n
    set active_tests = n.active_tests + 1,
        cpu_used = n.cpu_used + 0.5,
        memory_used_mib = n.memory_used_mib + 512,
        updated_at = now()
    where n.node_key = p_node_key;

    return query
    select cr.id,
           cr.student_id,
           cr.offering_id,
           cr.check_id,
           cr.environment_key,
           cr.answers,
           coalesce((
               select jsonb_agg(
                   jsonb_build_object(
                       'id', q.id,
                       'points', q.points,
                       'test_config', q.test_config
                   )
                   order by q.position, q.id
               )
               from public.assessment_questions q
               where q.check_id = cr.check_id and q.kind = 'python'
           ), '[]'::jsonb),
           e.image_digest
    from public.lesson_check_runs cr
    join public.managed_environments e on e.environment_key = cr.environment_key
    where cr.id = v_run_id;
end;
$$;

revoke all on function public.executor_claim_next_check(text) from public, anon, authenticated;
grant execute on function public.executor_claim_next_check(text) to service_role;

create function public.executor_check_lease_active(p_node_key text, p_check_run_id uuid)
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
        select 1 from public.lesson_check_runs cr
        where cr.id = p_check_run_id
          and cr.worker_node_key = p_node_key
          and cr.status = 'running'::public.run_status
          and cr.lease_expires_at > now()
    );
end;
$$;

revoke all on function public.executor_check_lease_active(text, uuid) from public, anon, authenticated;
grant execute on function public.executor_check_lease_active(text, uuid) to service_role;

create function public.executor_finish_check(
    p_node_key text,
    p_check_run_id uuid,
    p_status public.run_status,
    p_result jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_check_id uuid;
    v_python_ids text[];
    v_total_bytes integer;
begin
    if coalesce(auth.role(), '') <> 'service_role' then
        raise exception 'Executor service role required' using errcode = '42501';
    end if;
    if p_status not in ('completed'::public.run_status, 'timeout'::public.run_status,
                        'resource_limit'::public.run_status, 'system_failure'::public.run_status)
       or jsonb_typeof(p_result) is distinct from 'object'
       or octet_length(p_result::text) > 65536
       or p_result::text ~* '"[^"]*(test_config|hidden_test|expectedoutput|reference_code)[^"]*"[[:space:]]*:'
    then
        raise exception 'Invalid check result' using errcode = '22023';
    end if;

    select cr.check_id into v_check_id
    from public.lesson_check_runs cr
    where cr.id = p_check_run_id;
    if v_check_id is null then
        raise exception 'Check run was not found' using errcode = 'P0002';
    end if;

    select array_agg(q.id::text order by q.id::text)
    into v_python_ids
    from public.assessment_questions q
    where q.check_id = v_check_id and q.kind = 'python';

    if p_status = 'completed'::public.run_status then
        if (select count(*) from jsonb_object_keys(p_result)) <> 1
           or jsonb_typeof(p_result -> 'questions') is distinct from 'object'
           or (select count(*) from jsonb_object_keys(p_result -> 'questions')) <> coalesce(array_length(v_python_ids, 1), 0)
           or exists (
               select 1
               from jsonb_object_keys(p_result -> 'questions') as submitted(key)
               where submitted.key <> all (coalesce(v_python_ids, '{}'::text[]))
           ) then
            raise exception 'Check result questions do not match the check' using errcode = '22023';
        end if;
        if exists (
            select 1
            from jsonb_each(p_result -> 'questions') as entry(key, value)
            where jsonb_typeof(entry.value) is distinct from 'object'
               or (select count(*) from jsonb_object_keys(entry.value)) <> 2
               or jsonb_typeof(entry.value -> 'score') is distinct from 'number'
               or (entry.value ->> 'score')::numeric not between 0 and 100
               or jsonb_typeof(entry.value -> 'public_tests') is distinct from 'array'
               or jsonb_array_length(entry.value -> 'public_tests') > 100
               or exists (
                   select 1
                   from jsonb_array_elements(entry.value -> 'public_tests') as public_test(value)
                   where jsonb_typeof(public_test.value) is distinct from 'object'
                      or (select count(*) from jsonb_object_keys(public_test.value)) <> 2
                      or jsonb_typeof(public_test.value -> 'name') is distinct from 'string'
                      or length(public_test.value ->> 'name') not between 1 and 80
                      or jsonb_typeof(public_test.value -> 'passed') is distinct from 'boolean'
               )
        ) then
            raise exception 'Invalid check question result' using errcode = '22023';
        end if;
        select coalesce(sum(length(entry.value ->> 'score')), 0)
        into v_total_bytes
        from jsonb_each(p_result -> 'questions') as entry(key, value);
        if v_total_bytes > 32768 then
            raise exception 'Check result exceeds the public limit' using errcode = '22023';
        end if;
    else
        if (select count(*) from jsonb_object_keys(p_result)) <> 1
           or jsonb_typeof(p_result -> 'reason') is distinct from 'string'
           or (p_result ->> 'reason') not in ('test_time_limit', 'output_limit', 'container_memory_limit',
                                              'container_cleanup_failed', 'worker_shutdown', 'runner_process_failed',
                                              'sandbox_start_failed', 'invalid_runner_result',
                                              'verified_image_unavailable', 'worker_lease_expired') then
            raise exception 'Invalid check failure result' using errcode = '22023';
        end if;
    end if;

    update public.lesson_check_runs cr
    set status = p_status,
        result = p_result,
        completed_at = now(),
        lease_expires_at = null
    where cr.id = p_check_run_id
      and cr.worker_node_key = p_node_key
      and cr.status = 'running'::public.run_status
      and cr.lease_expires_at > now();
    if not found then
        raise exception 'Check lease is no longer active' using errcode = '55000';
    end if;

    update public.execution_nodes n
    set active_tests = greatest(n.active_tests - 1, 0),
        cpu_used = greatest(n.cpu_used - 0.5, 0),
        memory_used_mib = greatest(n.memory_used_mib - 512, 0),
        updated_at = now()
    where n.node_key = p_node_key;
end;
$$;

revoke all on function public.executor_finish_check(text, uuid, public.run_status, jsonb) from public, anon, authenticated;
grant execute on function public.executor_finish_check(text, uuid, public.run_status, jsonb) to service_role;

-- Scoring: objective answers keep their exact-match rule, while programming
-- questions take the executor score for their share of the question points.
drop function public.submit_lesson_check(uuid, uuid, jsonb);

create function public.submit_lesson_check(
    p_check_id uuid,
    p_offering_id uuid,
    p_answers jsonb,
    p_run_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_lesson_id uuid;
    v_total numeric(10, 2);
    v_earned numeric(10, 2) := 0;
    v_score numeric(6, 2);
    v_pass_score numeric(6, 2);
    v_passed boolean;
    v_attempt_id uuid;
    v_question record;
    v_answer jsonb;
    v_run_status public.run_status;
    v_run_result jsonb;
    v_run_answers jsonb;
    v_question_score numeric;
    v_has_python boolean;
begin
    if (select auth.uid()) is null or not private.is_active_user() then
        raise exception 'Authentication required' using errcode = '28000';
    end if;
    if jsonb_typeof(p_answers) is distinct from 'object' then
        raise exception 'Invalid answer payload' using errcode = '22023';
    end if;
    if octet_length(p_answers::text) > 10485760 then
        raise exception 'Invalid answer payload' using errcode = '22023';
    end if;
    if (select count(*) from jsonb_object_keys(p_answers)) > 100 then
        raise exception 'Invalid answer payload' using errcode = '22023';
    end if;
    if not private.can_run_offering(p_offering_id) then
        raise exception 'Check is not available' using errcode = '42501';
    end if;

    select l.id, c.passing_score
      into v_lesson_id, v_pass_score
    from public.class_course_offerings o
    join public.classes cl on cl.id = o.class_id and cl.status = 'active'
    join public.course_versions ver on ver.id = o.course_version_id and ver.status = 'published'::public.version_status
    join public.lessons l on l.course_version_id = ver.id
    join public.lesson_checks c on c.lesson_id = l.id
    where o.id = p_offering_id
      and o.status = 'active'::public.offering_status
      and c.id = p_check_id
      and (l.available_from is null or l.available_from <= now())
      and private.is_lesson_open(p_offering_id, l.id);

    if not found then
        raise exception 'Check is not available' using errcode = '42501';
    end if;

    if exists (
        select 1
        from jsonb_object_keys(p_answers) as submitted(key)
        where not exists (
            select 1 from public.assessment_questions q
            where q.check_id = p_check_id and q.id::text = submitted.key
        )
    ) then
        raise exception 'Answer contains an unknown question' using errcode = '22023';
    end if;

    select exists (
        select 1 from public.assessment_questions q
        where q.check_id = p_check_id and q.kind = 'python'
    ) into v_has_python;

    if v_has_python then
        if p_run_id is null then
            raise exception 'Programming checks require a graded check run' using errcode = '22023';
        end if;
        select cr.status, cr.result, cr.answers
          into v_run_status, v_run_result, v_run_answers
        from public.lesson_check_runs cr
        where cr.id = p_run_id
          and cr.student_id = (select auth.uid())
          and cr.offering_id = p_offering_id
          and cr.check_id = p_check_id;
        if v_run_status is null then
            raise exception 'Check run is not available' using errcode = '42501';
        end if;
        if v_run_status not in ('completed'::public.run_status, 'timeout'::public.run_status,
                                'resource_limit'::public.run_status) then
            raise exception 'Check run is not finished' using errcode = '22023';
        end if;
        for v_question in
            select q.id, q.points
            from public.assessment_questions q
            where q.check_id = p_check_id and q.kind = 'python'
            order by q.position
        loop
            if jsonb_typeof(p_answers -> v_question.id::text) is distinct from 'string'
               or (p_answers -> v_question.id::text) is distinct from (v_run_answers -> v_question.id::text) then
                raise exception 'Programming answers changed after the check run' using errcode = '22023';
            end if;
            if v_run_status = 'completed'::public.run_status then
                v_question_score := nullif(v_run_result -> 'questions' -> v_question.id::text ->> 'score', '')::numeric;
                if v_question_score is null or v_question_score not between 0 and 100 then
                    raise exception 'Check run result is incomplete' using errcode = '22023';
                end if;
                v_earned := v_earned + round(v_question.points * v_question_score / 100, 2);
            end if;
        end loop;
    elsif p_run_id is not null then
        raise exception 'Check has no programming questions' using errcode = '22023';
    end if;

    select coalesce(sum(q.points), 0)
      into v_total
    from public.assessment_questions q
    where q.check_id = p_check_id;
    if v_total <= 0 then
        raise exception 'Check has no scorable questions' using errcode = '22023';
    end if;

    for v_question in
        select id, kind, correct_answer, points
        from public.assessment_questions
        where check_id = p_check_id and kind <> 'python'
        order by position
    loop
        v_answer := p_answers -> v_question.id::text;
        if v_question.kind = 'multiple_choice' then
            if jsonb_typeof(v_answer) = 'array'
               and (
                   select array_agg(value order by value)
                   from jsonb_array_elements_text(v_answer) as submitted(value)
               ) is not distinct from (
                   select array_agg(value order by value)
                   from jsonb_array_elements_text(v_question.correct_answer) as expected(value)
               ) then
                v_earned := v_earned + v_question.points;
            end if;
        elsif v_answer = v_question.correct_answer then
            v_earned := v_earned + v_question.points;
        end if;
    end loop;

    v_score := round((v_earned / v_total) * 100, 2);
    v_passed := v_score >= v_pass_score;
    insert into public.lesson_check_attempts (student_id, offering_id, check_id, answers, score, passed)
    values ((select auth.uid()), p_offering_id, p_check_id, p_answers, v_score, v_passed)
    returning id into v_attempt_id;

    if v_passed then
        insert into public.learning_records (student_id, offering_id, lesson_id, completed_at)
        values ((select auth.uid()), p_offering_id, v_lesson_id, now())
        on conflict (student_id, offering_id, lesson_id)
        do update set completed_at = coalesce(public.learning_records.completed_at, excluded.completed_at);
    end if;

    return jsonb_build_object('attemptId', v_attempt_id, 'score', v_score, 'passed', v_passed);
end;
$$;

revoke all on function public.submit_lesson_check(uuid, uuid, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.submit_lesson_check(uuid, uuid, jsonb, uuid) to authenticated;
