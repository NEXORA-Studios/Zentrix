-- Use the exact class, not get_my_entitlement() or any trial on the account.
-- Legacy ordering matches the API: own live grant, then the first assigned
-- teacher's live seat (by teacher ID). No unscoped organizations or seats.
create function private.student_class_grant(p_class uuid, p_student uuid)
returns table(subscription_id uuid, is_trial boolean)
language sql stable security invoker set search_path = '' as $$
    select s.id, s.status = 'trial'
    from public.classes c
    join public.subscriptions s on (
        (c.workspace_type = 'organization' and s.owner_type = 'organization' and s.owner_id = c.organization_id
            and private.organization_class_member(c.organization_id, p_student))
        or (c.workspace_type = 'personal' and s.owner_type = 'account' and s.owner_id = c.personal_owner_id
            and exists (select from public.subscription_members sm where sm.subscription_id = s.id
                and sm.user_id = p_student and sm.removed_at is null))
        or (c.workspace_type = 'legacy' and s.owner_type = 'account' and (s.owner_id = p_student
            or (exists (select from public.class_teachers t where t.class_id = c.id and t.teacher_id = s.owner_id)
                and exists (select from public.subscription_members sm where sm.subscription_id = s.id
                    and sm.user_id = p_student and sm.removed_at is null))))
    )
    where c.id = p_class and s.status in ('active', 'trial')
      and (s.current_period_end is null or s.current_period_end > now())
    order by (s.owner_id = p_student and s.owner_type = 'account') desc, s.owner_id
    limit 1;
$$;

create function private.student_offering_write_grant(p_offering uuid, p_student uuid)
returns table(subscription_id uuid, is_trial boolean)
language plpgsql security invoker set search_path = '' as $$
declare
    c public.classes%rowtype;
    v_owner uuid;
begin
    perform private.lock_workspace_lifecycle();
    select cls.* into c from public.class_course_offerings o join public.classes cls on cls.id = o.class_id
    join public.class_memberships m on m.class_id = cls.id and m.student_id = p_student and m.removed_at is null
    join public.profiles p on p.user_id = m.student_id and p.status = 'active' and not p.must_change_password
    where o.id = p_offering and private.has_role(p_student, 'student');
    if not found then return; end if;
    if c.workspace_type = 'personal' then
        perform public.server_sync_account_pause(c.personal_owner_id);
    elsif c.workspace_type = 'legacy' then
        for v_owner in select p_student union select t.teacher_id from public.class_teachers t where t.class_id = c.id
            order by 1
        loop
            perform public.server_sync_account_pause(v_owner);
        end loop;
    end if;
    return query select g.subscription_id, g.is_trial from private.student_class_grant(c.id, p_student) g;
end;
$$;
revoke all on function private.student_class_grant(uuid,uuid), private.student_offering_write_grant(uuid,uuid)
    from public, anon, authenticated;

-- One trial grant's budget does not include unrelated work. Each newly queued
-- run remembers the trial (if any) used for admission; older rows are not
-- retroactively attributed because the historical grant cannot be inferred.
alter table public.execution_runs add column trial_subscription_id uuid references public.subscriptions(id);
alter table public.lesson_check_runs add column trial_subscription_id uuid references public.subscriptions(id);
create index execution_runs_trial_student_recent_idx on public.execution_runs(student_id, trial_subscription_id, created_at)
    where trial_subscription_id is not null;
create index lesson_check_runs_trial_student_recent_idx on public.lesson_check_runs(student_id, trial_subscription_id, created_at)
    where trial_subscription_id is not null;

create function private.check_trial_run_budget(p_student uuid, p_grant uuid)
returns void language plpgsql security invoker set search_path = '' as $$
begin
    if exists (select from public.execution_runs r where r.student_id = p_student and r.trial_subscription_id = p_grant
            and r.status in ('queued','running'))
       or exists (select from public.lesson_check_runs r where r.student_id = p_student and r.trial_subscription_id = p_grant
            and r.status in ('queued','running')) then
        raise exception 'Trial concurrency limit reached' using errcode = '55000';
    end if;
    if (select count(*) from public.execution_runs r where r.student_id = p_student and r.trial_subscription_id = p_grant
            and r.created_at >= now() - interval '24 hours')
       + (select count(*) from public.lesson_check_runs r where r.student_id = p_student and r.trial_subscription_id = p_grant
            and r.created_at >= now() - interval '24 hours') >= 10 then
        raise exception 'Trial daily run limit reached' using errcode = '55000';
    end if;
end;
$$;
revoke all on function private.check_trial_run_budget(uuid,uuid) from public, anon, authenticated;

-- Restrictive entitlement checks compose with the original access/window RLS;
-- the SELECT policies remain unchanged for expiry/read-only behavior.
create function private.student_can_write_offering(p_offering uuid)
returns boolean language sql stable security definer set search_path = '' as $$
    select (select auth.uid()) is not null and exists (
        select from public.class_course_offerings o
        cross join lateral private.student_class_grant(o.class_id, (select auth.uid())) g
        where o.id = p_offering and private.has_class_role(o.class_id, 'student')
    );
$$;
revoke all on function private.student_can_write_offering(uuid) from public, anon, authenticated;
grant execute on function private.student_can_write_offering(uuid) to authenticated;

create policy learning_records_insert_live_workspace on public.learning_records as restrictive
    for insert to authenticated with check (private.student_can_write_offering(offering_id));
create policy learning_records_update_live_workspace on public.learning_records as restrictive
    for update to authenticated using (private.student_can_write_offering(offering_id))
    with check (private.student_can_write_offering(offering_id));
create policy notebook_insert_live_workspace on public.notebook_workspaces as restrictive
    for insert to authenticated with check (private.student_can_write_offering(offering_id));
create policy notebook_update_live_workspace on public.notebook_workspaces as restrictive
    for update to authenticated using (private.student_can_write_offering(offering_id))
    with check (private.student_can_write_offering(offering_id));
-- can_run_offering is also used for task-window reads, so gate storage writes
-- separately rather than making expired lesson/task contents disappear.
create policy learner_files_insert_live_workspace on storage.objects as restrictive
    for insert to authenticated with check (case
        when bucket_id <> 'learner-files' then true
        when (storage.foldername(name))[3] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            then private.student_can_write_offering(((storage.foldername(name))[3])::uuid)
        else false end);
create policy learner_files_update_live_workspace on storage.objects as restrictive
    for update to authenticated using (case
        when bucket_id <> 'learner-files' then true
        when (storage.foldername(name))[3] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            then private.student_can_write_offering(((storage.foldername(name))[3])::uuid)
        else false end) with check (case
        when bucket_id <> 'learner-files' then true
        when (storage.foldername(name))[3] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            then private.student_can_write_offering(((storage.foldername(name))[3])::uuid)
        else false end);
create policy learner_files_delete_live_workspace on storage.objects as restrictive
    for delete to authenticated using (case
        when bucket_id <> 'learner-files' then true
        when (storage.foldername(name))[3] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            then private.student_can_write_offering(((storage.foldername(name))[3])::uuid)
        else false end);


create or replace function public.server_request_notebook_run(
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
    v_grant uuid;
    v_trial boolean;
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

    select g.subscription_id, g.is_trial into v_grant, v_trial
    from private.student_offering_write_grant(p_offering_id, p_student_id) g;
    if v_grant is null then
        raise exception 'Active course entitlement required' using errcode = '42501';
    end if;

    select t.environment_key into v_environment_key
    from public.tasks t
    join public.course_versions v on v.id = t.course_version_id and v.status = 'published'::public.version_status
    join public.class_course_offerings o on o.course_version_id = v.id and o.id = p_offering_id and o.status = 'active'::public.offering_status
    join public.classes c on c.id = o.class_id and c.status = 'active'
    join public.profiles p on p.user_id = p_student_id and private.has_role(p.user_id, 'student'::public.app_role)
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

    if v_trial then perform private.check_trial_run_budget(p_student_id, v_grant); end if;

    insert into public.execution_runs (student_id, offering_id, task_id, environment_key, idempotency_key, document, cell_index, max_runtime_seconds, trial_subscription_id)
    values (p_student_id, p_offering_id, p_task_id, v_environment_key, p_idempotency_key, p_document, p_cell_index,
            case when v_trial then 15 else 60 end, case when v_trial then v_grant end)
    returning id into v_run_id;
    return v_run_id;
end;
$$;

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
    v_grant uuid;
    v_trial boolean;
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

    select g.subscription_id, g.is_trial into v_grant, v_trial
    from private.student_offering_write_grant(p_offering_id, p_student_id) g;
    if v_grant is null then
        raise exception 'Active course entitlement required' using errcode = '42501';
    end if;

    select ver.id
    into v_version_id
    from public.class_course_offerings o
    join public.classes c on c.id = o.class_id and c.status = 'active'
    join public.course_versions ver on ver.id = o.course_version_id and ver.status = 'published'::public.version_status
    join public.profiles p on p.user_id = p_student_id
         and private.has_role(p.user_id, 'student'::public.app_role)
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

    if v_trial then perform private.check_trial_run_budget(p_student_id, v_grant); end if;

    insert into public.lesson_check_runs (
        student_id, offering_id, check_id, environment_key, idempotency_key, answers, trial_subscription_id
    )
    values (p_student_id, p_offering_id, p_check_id, v_environment_key, p_idempotency_key, p_answers, case when v_trial then v_grant end)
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

    if not exists (select from private.student_offering_write_grant(p_offering_id, p_student_id)) then
        raise exception 'Active course entitlement required' using errcode = '42501';
    end if;

    select t.environment_key into v_environment_key
    from public.tasks t
    join public.course_versions v on v.id = t.course_version_id and v.status = 'published'::public.version_status
    join public.class_course_offerings o on o.course_version_id = v.id and o.id = p_offering_id and o.status = 'active'::public.offering_status
    join public.classes c on c.id = o.class_id and c.status = 'active'
    join public.profiles p on p.user_id = p_student_id and private.has_role(p.user_id, 'student')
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

create or replace function public.submit_lesson_check(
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
    if not exists (select from private.student_offering_write_grant(p_offering_id, (select auth.uid())))
       or not private.can_run_offering(p_offering_id) then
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
