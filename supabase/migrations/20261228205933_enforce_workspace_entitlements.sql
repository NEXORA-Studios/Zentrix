-- Class membership grants reads; the target class workspace grants writes.
-- Expiry leaves history readable. Removing an organization seat ends its class
-- assignments, without removing Keys, submissions, feedback or audit history.
create function private.organization_class_member(p_org uuid, p_user uuid)
returns boolean language sql stable security invoker set search_path = '' as $$
    select exists (select from public.organization_members
        where organization_id = p_org and user_id = p_user and removed_at is null);
$$;

create or replace function private.has_class_role(p_class_id uuid, p_role public.app_role)
returns boolean language sql stable security definer set search_path = '' as $$
    select private.has_live_auth_session() and exists (
        select from public.profiles p cross join public.classes c
        where c.id = p_class_id and p.user_id = (select auth.uid()) and p.status = 'active'
          and not p.must_change_password and private.has_role(p.user_id, p_role)
          and (c.workspace_type <> 'organization' or private.organization_class_member(c.organization_id, p.user_id))
          and ((p_role = 'student' and exists (select from public.class_memberships m
                    where m.class_id = c.id and m.student_id = p.user_id and m.removed_at is null))
            or (p_role = 'teacher' and (c.workspace_type <> 'personal' or c.personal_owner_id = p.user_id)
                and exists (select from public.class_teachers t where t.class_id = c.id and t.teacher_id = p.user_id)))
    );
$$;

-- Membership reads do not require a live subscription. Self-owned historical
-- submissions/feedback are still governed by their original separate policies.
alter policy class_memberships_read_authorized on public.class_memberships using (
    private.is_active_user() and (private.is_active_admin()
        or private.has_class_role(class_id, 'teacher')
        or (student_id = (select auth.uid()) and private.has_class_role(class_id, 'student')))
);

create function private.revoke_organization_class_assignments()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
    if old.removed_at is null and (tg_op = 'DELETE' or new.removed_at is not null) then
        update public.class_memberships m set removed_at = statement_timestamp()
        from public.classes c where c.id = m.class_id and c.organization_id = old.organization_id
            and m.student_id = old.user_id and m.removed_at is null;
        -- The mapping has no dependent foreign keys or class ownership role.
        delete from public.class_teachers t using public.classes c
        where c.id = t.class_id and c.organization_id = old.organization_id and t.teacher_id = old.user_id;
    end if;
    return null;
end;
$$;
create trigger organization_members_revoke_class_assignments
    after update of removed_at or delete on public.organization_members
    for each row execute function private.revoke_organization_class_assignments();
comment on trigger organization_members_revoke_class_assignments on public.organization_members is
    'Leaving ends current assignments; a subsequent paid seat does not reinstate them. Historical work and class Keys are unchanged.';

-- Retire already orphaned organization assignments in upgraded installations.
update public.class_memberships m set removed_at = statement_timestamp()
from public.classes c where c.id = m.class_id and c.organization_id is not null and m.removed_at is null
    and not private.organization_class_member(c.organization_id, m.student_id);
delete from public.class_teachers t using public.classes c where c.id = t.class_id
    and ((c.organization_id is not null and not private.organization_class_member(c.organization_id, t.teacher_id))
        or (c.personal_owner_id is not null and c.personal_owner_id <> t.teacher_id));

-- Mutations touching workspace/account roles/coverage share the existing Console
-- advisory lock. Acquire it BEFORE any Key, organization, profile, or subscription
-- row locks. Low-level single-account pause sync, which takes no organization/Key
-- locks, may also run on its own. Purposefully serializes these short mutations.
create function private.lock_workspace_lifecycle()
returns void language sql volatile security invoker set search_path = '' as $$
    select pg_advisory_xact_lock(hashtext('zentrix.console.roles'));
$$;

create function private.teacher_require_class_write(p_class_id uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare
    c public.classes%rowtype;
begin
    perform private.lock_workspace_lifecycle();
    if not private.has_class_role(p_class_id, 'teacher') then
        raise exception 'Class teacher required' using errcode = '42501';
    end if;
    select * into strict c from public.classes where id = p_class_id;
    if c.workspace_type = 'legacy' then return; end if;
    if c.workspace_type = 'personal' then perform public.server_sync_account_pause(c.personal_owner_id); end if;
    if not exists (select from public.subscriptions s where s.owner_id = coalesce(c.organization_id, c.personal_owner_id)
        and s.owner_type = case when c.organization_id is null then 'account' else 'organization' end::public.subscription_owner_type
        and s.status in ('active', 'trial') and (s.current_period_end is null or s.current_period_end > statement_timestamp())) then
        raise exception 'Active workspace subscription required' using errcode = '55000';
    end if;
end;
$$;

create or replace function public.admin_set_class_teacher(p_class_id uuid, p_teacher_id uuid, p_assign boolean, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
    c public.classes%rowtype;
begin
    perform private.lock_workspace_lifecycle();
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_assign is null or length(trim(coalesce(p_reason, ''))) = 0 then
        raise exception 'Assignment and reason are required' using errcode = '22023';
    end if;
    select * into c from public.classes where id = p_class_id;
    if not found then raise exception 'Class not found' using errcode = 'P0002'; end if;
    if p_assign then
        if not exists (select from public.profiles p where p.user_id = p_teacher_id and p.status = 'active'
            and private.has_role(p.user_id, 'teacher')) then
            raise exception 'Active teacher account required' using errcode = '22023';
        end if;
        if (c.workspace_type = 'organization' and not private.organization_class_member(c.organization_id, p_teacher_id))
           or (c.workspace_type = 'personal' and c.personal_owner_id is distinct from p_teacher_id) then
            raise exception 'Teacher does not belong to this class workspace' using errcode = '42501';
        end if;
        if c.workspace_type = 'personal' then perform public.server_sync_account_pause(p_teacher_id); end if;
        if c.workspace_type <> 'legacy' and not exists (select from public.subscriptions s
            where s.owner_id = coalesce(c.organization_id, c.personal_owner_id)
              and s.owner_type = case when c.organization_id is null then 'account' else 'organization' end::public.subscription_owner_type
              and s.status in ('active', 'trial') and (s.current_period_end is null or s.current_period_end > statement_timestamp())) then
            raise exception 'Active workspace subscription required' using errcode = '55000';
        end if;
        insert into public.class_teachers (class_id, teacher_id) values (p_class_id, p_teacher_id) on conflict do nothing;
    else
        delete from public.class_teachers where class_id = p_class_id and teacher_id = p_teacher_id;
    end if;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values ((select auth.uid()), case when p_assign then 'class_teacher_assigned' else 'class_teacher_removed' end,
        'class', p_class_id::text, 'success', p_reason, jsonb_build_object('teacher_id', p_teacher_id));
end;
$$;

revoke all on function private.organization_class_member(uuid,uuid), private.revoke_organization_class_assignments(),
    private.lock_workspace_lifecycle(), private.teacher_require_class_write(uuid) from public, anon, authenticated;
-- Invoker functions called by existing service_role RPCs still need private ACLs.
grant usage on schema private to service_role;
grant execute on function private.lock_workspace_lifecycle() to service_role;

-- Keep original entry points and ACLs; replace only the affected bodies.
create or replace function public.teacher_create_offering(p_class_id uuid, p_version_id uuid, p_name text, p_timezone text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_offering_id uuid;
begin
    perform private.teacher_require_class_write(p_class_id);
    if length(trim(p_name)) not between 1 and 180 or not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p_timezone) then
        raise exception 'Invalid course offering name or time zone' using errcode = '22023';
    end if;
    if not exists (
        select 1 from public.course_versions v
        join public.courses c on c.id = v.course_id
        where v.id = p_version_id and v.status = 'published'::public.version_status
          and c.status = 'published'::public.course_status
    ) then
        raise exception 'Only a published course version may be assigned' using errcode = '55000';
    end if;

    insert into public.class_course_offerings (class_id, course_version_id, name, timezone)
    values (p_class_id, p_version_id, trim(p_name), p_timezone)
    returning id into v_offering_id;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
    values ((select auth.uid()), 'course_assigned_to_class', 'class_course_offering', v_offering_id::text, 'success',
        jsonb_build_object('class_id', p_class_id, 'version_id', p_version_id));
    return v_offering_id;
end;
$$;

create or replace function public.teacher_save_offering_rules(p_offering_id uuid, p_lesson_rules jsonb, p_task_rules jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_class_id uuid;
    v_version_id uuid;
    v_rule jsonb;
    v_lesson_id uuid;
    v_task_id uuid;
    v_open_at timestamptz;
    v_due_at timestamptz;
begin
    if (select auth.uid()) is null then
        raise exception 'Authentication required' using errcode = '28000';
    end if;
    select o.class_id, o.course_version_id into v_class_id, v_version_id
    from public.class_course_offerings o
    where o.id = p_offering_id and o.status = 'active'::public.offering_status;
    perform private.teacher_require_class_write(v_class_id);
    if jsonb_typeof(p_lesson_rules) <> 'array' or jsonb_array_length(p_lesson_rules) > 500
       or jsonb_typeof(p_task_rules) <> 'array' or jsonb_array_length(p_task_rules) > 500 then
        raise exception 'Invalid arrangement rules' using errcode = '22023';
    end if;

    for v_rule in select value from jsonb_array_elements(p_lesson_rules) loop
        v_lesson_id := (v_rule ->> 'lessonId')::uuid;
        v_open_at := nullif(v_rule ->> 'openAt', '')::timestamptz;
        if not exists (select 1 from public.lessons l where l.id = v_lesson_id and l.course_version_id = v_version_id) then
            raise exception 'Lesson does not belong to this course arrangement' using errcode = '22023';
        end if;
        insert into public.offering_lesson_rules (offering_id, lesson_id, open_at_override, updated_at)
        values (p_offering_id, v_lesson_id, v_open_at, now())
        on conflict (offering_id, lesson_id) do update set open_at_override = excluded.open_at_override, updated_at = now();
    end loop;

    for v_rule in select value from jsonb_array_elements(p_task_rules) loop
        v_task_id := (v_rule ->> 'taskId')::uuid;
        v_open_at := nullif(v_rule ->> 'availableFrom', '')::timestamptz;
        v_due_at := nullif(v_rule ->> 'dueAt', '')::timestamptz;
        if not exists (select 1 from public.tasks t where t.id = v_task_id and t.course_version_id = v_version_id) then
            raise exception 'Task does not belong to this course arrangement' using errcode = '22023';
        end if;
        if v_open_at is not null and v_due_at is not null and v_due_at < v_open_at then
            raise exception 'Task deadline precedes opening time' using errcode = '22023';
        end if;
        insert into public.offering_task_rules (offering_id, task_id, available_from_override, due_at_override, updated_at)
        values (p_offering_id, v_task_id, v_open_at, v_due_at, now())
        on conflict (offering_id, task_id) do update set
            available_from_override = excluded.available_from_override,
            due_at_override = excluded.due_at_override,
            updated_at = now();
    end loop;

    insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
    values ((select auth.uid()), 'offering_rules_saved', 'class_course_offering', p_offering_id::text, 'success',
        jsonb_build_object('lesson_rules', jsonb_array_length(p_lesson_rules), 'task_rules', jsonb_array_length(p_task_rules)));
end;
$$;

create or replace function public.teacher_grade_submission(
    p_submission_id uuid,
    p_rubric jsonb,
    p_manual_score numeric,
    p_feedback text,
    p_decision public.feedback_decision,
    p_reason text default null
)
returns table (feedback_id uuid, total_score numeric, final_decision public.feedback_decision)
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_class_id uuid;
    v_student_id uuid;
    v_task_id uuid;
    v_task_rubric jsonb;
    v_auto_score numeric;
    v_total numeric;
    v_final_decision public.feedback_decision;
    v_feedback_id uuid;
begin
    perform private.lock_workspace_lifecycle();
    if (select auth.uid()) is null or not private.is_active_teacher() then
        raise exception 'Active teacher account required' using errcode = '42501';
    end if;
    if jsonb_typeof(p_rubric) <> 'object' or octet_length(p_rubric::text) > 32768
       or p_manual_score not between 0 and 100 or length(p_feedback) > 10000
       or p_decision not in ('needs_revision'::public.feedback_decision, 'passed'::public.feedback_decision) then
        raise exception 'Invalid grading data' using errcode = '22023';
    end if;

    if p_decision = 'needs_revision'::public.feedback_decision and length(trim(coalesce(p_reason, ''))) = 0 then
        raise exception 'A reason is required when requesting revisions' using errcode = '22023';
    end if;
    if exists (select 1 from public.grade_feedback g where g.submission_id = p_submission_id)
       and length(trim(coalesce(p_reason, ''))) = 0 then
        raise exception 'A reason is required when changing a grade' using errcode = '22023';
    end if;

    select o.class_id, s.student_id, s.task_id, tr.score
      into v_class_id, v_student_id, v_task_id, v_auto_score
    from public.submission_snapshots s
    join public.class_course_offerings o on o.id = s.offering_id
    join public.test_runs tr on tr.submission_id = s.id
    where s.id = p_submission_id
      and s.status = 'completed'::public.submission_status
      and tr.status in ('passed'::public.test_status, 'failed'::public.test_status, 'timeout'::public.test_status, 'resource_limit'::public.test_status)
      and tr.score is not null
      and private.has_class_role(o.class_id, 'teacher'::public.app_role)
      and not exists (
          select 1 from public.submission_snapshots newer
          where newer.student_id = s.student_id and newer.offering_id = s.offering_id and newer.task_id = s.task_id
            and newer.created_at > s.created_at and newer.status = 'completed'::public.submission_status
      )
    order by tr.created_at desc
    limit 1;
    if v_student_id is null then
        raise exception 'Submission is unavailable or is not the latest valid submission for your class' using errcode = '42501';
    end if;

    perform private.teacher_require_class_write(v_class_id);

    select t.grading_rubric into v_task_rubric from public.tasks t where t.id = v_task_id;
    if v_task_rubric is null then
        raise exception 'Task rubric is unavailable' using errcode = '55000';
    end if;
    if (select count(*) from jsonb_object_keys(p_rubric)) <> jsonb_array_length(v_task_rubric -> 'criteria') then
        raise exception 'Rubric criteria do not match the task configuration' using errcode = '22023';
    end if;
    if exists (
        select 1
        from jsonb_array_elements(v_task_rubric -> 'criteria') as criterion(value)
        left join lateral (select p_rubric -> (criterion.value ->> 'id') as value) submitted on true
        where submitted.value is null
           or jsonb_typeof(submitted.value) <> 'object'
           or coalesce((submitted.value ->> 'score')::numeric, -1) < 0
           or (submitted.value ->> 'score')::numeric > (criterion.value ->> 'max_score')::numeric
           or length(coalesce(submitted.value ->> 'comment', '')) > 2000
    ) then
        raise exception 'Rubric scores do not match configured criteria' using errcode = '22023';
    end if;
    if (select sum((entry.value ->> 'score')::numeric) from jsonb_each(p_rubric) as entry(key, value)) <> p_manual_score then
        raise exception 'Manual score must equal the sum of rubric scores' using errcode = '22023';
    end if;

    select round((coalesce(v_auto_score, 0) * t.auto_test_weight + p_manual_score * t.manual_weight) / 100, 2)
      into v_total
    from public.tasks t where t.id = v_task_id;
    if v_total is null then
        raise exception 'Task grading rules are unavailable' using errcode = '55000';
    end if;

    if p_decision = 'passed'::public.feedback_decision and (
        v_total < (select t.passing_score from public.tasks t where t.id = v_task_id)
        or exists (
            select 1 from public.tasks t
            where t.id = v_task_id
              and ((t.minimum_auto_score is not null and coalesce(v_auto_score, 0) < t.minimum_auto_score)
                   or (t.minimum_manual_score is not null and p_manual_score < t.minimum_manual_score))
        )
    ) then
        raise exception 'Passing decision requires reaching the task pass score and minimum scores' using errcode = '22023';
    end if;
    v_final_decision := p_decision;

    insert into public.grade_feedback (submission_id, teacher_id, rubric, score, feedback, decision, reason)
    values (p_submission_id, (select auth.uid()), p_rubric || jsonb_build_object('auto_test_score', v_auto_score, 'manual_score', p_manual_score), v_total, p_feedback, v_final_decision, p_reason)
    returning id into v_feedback_id;

    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values ((select auth.uid()), 'submission_graded', 'submission_snapshot', p_submission_id::text, 'success', p_reason,
        jsonb_build_object('feedback_id', v_feedback_id, 'score', v_total, 'decision', v_final_decision));
    return query select v_feedback_id, v_total, v_final_decision;
end;
$$;

create or replace function public.teacher_create_registration_key(
    p_class_id uuid,
    p_code text,
    p_max_uses integer default 50,
    p_expires_at timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_id uuid;
begin
    perform private.teacher_require_class_write(p_class_id);
    if p_code is null or p_code !~ '^[A-Z0-9]{6,16}$' then
        raise exception 'Invalid registration key code' using errcode = '22023';
    end if;
    if p_max_uses is null or p_max_uses not between 1 and 500 then
        raise exception 'maxUses must be between 1 and 500' using errcode = '22023';
    end if;
    if p_expires_at is not null and p_expires_at <= now() then
        raise exception 'Expiry must be in the future' using errcode = '22023';
    end if;

    insert into public.registration_keys (class_id, created_by, code, max_uses, expires_at)
    values (p_class_id, (select auth.uid()), p_code, p_max_uses, p_expires_at)
    returning id into v_id;

    insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
    values ((select auth.uid()), 'registration_key_created', 'registration_key', v_id::text, 'success',
        jsonb_build_object('class_id', p_class_id, 'max_uses', p_max_uses, 'expires_at', p_expires_at));
    return v_id;
end;
$$;

create or replace function public.teacher_revoke_registration_key(p_key_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_class_id uuid;
begin
    select k.class_id into v_class_id from public.registration_keys k where k.id = p_key_id;
    if v_class_id is null then raise exception 'Registration key not found' using errcode = 'P0002'; end if;
    perform private.teacher_require_class_write(v_class_id);
    update public.registration_keys k
    set revoked_at = coalesce(k.revoked_at, now())
    where k.id = p_key_id;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
    values ((select auth.uid()), 'registration_key_revoked', 'registration_key', p_key_id::text, 'success',
        jsonb_build_object('class_id', v_class_id));
end;
$$;

create or replace function public.teacher_list_registration_keys()
returns table (
    id uuid,
    class_id uuid,
    class_name text,
    code text,
    max_uses integer,
    used_count integer,
    expires_at timestamptz,
    revoked_at timestamptz,
    created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
    select k.id, k.class_id, c.name, k.code, k.max_uses, k.used_count, k.expires_at, k.revoked_at, k.created_at
    from public.registration_keys k
    join public.classes c on c.id = k.class_id
    join public.class_teachers ct on ct.class_id = k.class_id and ct.teacher_id = (select auth.uid())
    where private.has_class_role(c.id, 'teacher')
    order by k.created_at desc;
$$;

create or replace function private.create_workspace_class(p_name text, p_timezone text, p_teacher_id uuid,
    p_workspace_type text, p_organization_id uuid)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
    v_class uuid;
begin
    perform private.lock_workspace_lifecycle();
    if length(trim(coalesce(p_name, ''))) not between 1 and 120
       or not exists (select from pg_catalog.pg_timezone_names where name = p_timezone)
       or p_workspace_type is null or p_workspace_type not in ('personal', 'organization')
       or (p_workspace_type = 'organization') <> (p_organization_id is not null) then
        raise exception 'Invalid class name, timezone or workspace' using errcode = '22023';
    end if;
    if p_organization_id is not null then
        perform 1 from public.organizations where id = p_organization_id for update;
        if not found or not exists (select from public.organization_members where organization_id = p_organization_id
            and user_id = p_teacher_id and removed_at is null) then
            raise exception 'Teacher must belong to this organization' using errcode = '42501';
        end if;
    end if;
    perform 1 from public.profiles where user_id = p_teacher_id and status = 'active' for update;
    if not found or not private.has_role(p_teacher_id, 'teacher') then
        raise exception 'Active teacher required' using errcode = '42501';
    end if;
    if p_workspace_type = 'personal' then
        perform public.server_sync_account_pause(p_teacher_id);
    end if;
    perform 1 from public.subscriptions where owner_type = case when p_workspace_type = 'personal'
        then 'account'::public.subscription_owner_type else 'organization'::public.subscription_owner_type end
        and owner_id = coalesce(p_organization_id, p_teacher_id) and status in ('trial', 'active')
        and (current_period_end is null or current_period_end > now()) for update;
    if not found then raise exception 'Active workspace subscription required' using errcode = '55000'; end if;

    insert into public.classes(name, timezone, workspace_type, personal_owner_id, organization_id)
    values (trim(p_name), p_timezone, p_workspace_type,
        case when p_workspace_type = 'personal' then p_teacher_id end, p_organization_id)
    returning id into v_class;
    insert into public.class_teachers(class_id, teacher_id) values (v_class, p_teacher_id);
    insert into public.audit_events(actor_id, action, object_type, object_id, result, details)
    values (auth.uid(), 'class_created', 'class', v_class::text, 'success',
        jsonb_build_object('timezone', p_timezone, 'teacher_id', p_teacher_id,
            'workspace_type', p_workspace_type, 'organization_id', p_organization_id));
    return v_class;
end;
$$;

create or replace function private.class_admission(p_class uuid, p_student uuid, p_mode text)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
    c public.classes%rowtype;
    v_subscription uuid;
    v_limit integer;
    v_membership uuid;
    v_member boolean;
begin
    perform private.lock_workspace_lifecycle();
    if p_mode is null or p_mode not in ('precheck', 'key', 'manual') then
        raise exception 'Invalid admission mode' using errcode = '22023';
    end if;
    select * into c from public.classes where id = p_class;
    if not found then raise exception 'Class not found' using errcode = 'P0002'; end if;
    if c.workspace_type = 'organization' then
        -- Same organization row lock as capacity approval and direct membership changes.
        select seat_limit into v_limit from public.organizations where id = c.organization_id for update;
    end if;
    if p_mode <> 'precheck' then
        perform 1 from public.profiles where user_id = p_student and status = 'active' for update;
        if not found then raise exception 'Account is not active' using errcode = '42501'; end if;
    end if;

    if c.workspace_type = 'organization' then
        select exists (select from public.organization_members where organization_id = c.organization_id
            and user_id = p_student and removed_at is null) into v_member;
        if not v_member and v_limit is not null and (select count(*) from public.organization_members
            where organization_id = c.organization_id and removed_at is null) >= v_limit then
            raise exception '组织席位已满（最多 % 个账号）', v_limit using errcode = '55000';
        end if;
        if p_mode = 'precheck' then return null; end if;
        perform public.server_sync_account_pause(p_student);
        if not v_member then
            insert into public.organization_members(organization_id, user_id, join_source)
            values (c.organization_id, p_student, p_mode)
            on conflict (organization_id, user_id) do update set removed_at = null,
                created_at = now(), join_source = excluded.join_source;
            insert into public.audit_events(actor_id, action, object_type, object_id, result, details)
            values (case when p_mode = 'manual' then auth.uid() end, 'organization_member_assigned',
                'organization', c.organization_id::text, 'success',
                jsonb_build_object('user_id', p_student, 'class_id', p_class, 'source', p_mode));
            perform public.server_sync_account_pause(p_student);
        end if;
    else
        select s.id, p.seat_limit into v_subscription, v_limit
        from public.subscriptions s join public.plans p on p.code = s.plan_code
        where s.owner_type = 'account' and (s.owner_id = c.personal_owner_id or
            (c.workspace_type = 'legacy' and exists (select from public.class_teachers ct
                where ct.class_id = p_class and ct.teacher_id = s.owner_id)))
        order by (s.status in ('trial', 'active', 'paused')) desc, s.created_at desc, s.id desc
        limit 1 for update of s;
        if v_subscription is null and c.workspace_type = 'personal' then
            raise exception 'Personal subscription not found' using errcode = '55000';
        end if;
        if v_subscription is not null and not exists (select from public.subscription_members
            where subscription_id = v_subscription and user_id = p_student and removed_at is null) then
            if p_student <> (select owner_id from public.subscriptions where id = v_subscription)
               and v_limit is not null and (select count(*) + 1 from public.subscription_members m
                   join public.subscriptions s on s.id = m.subscription_id
                   where m.subscription_id = v_subscription and m.removed_at is null and m.user_id <> s.owner_id) >= v_limit then
                -- Reserve the owner's seat even while its account is disabled.
                raise exception '班级席位已满（最多 % 个账号），请联系老师升级订阅', v_limit using errcode = '55000';
            end if;
            if p_mode <> 'precheck' then
                insert into public.subscription_members(subscription_id, user_id) values (v_subscription, p_student)
                on conflict (subscription_id, user_id) do update set removed_at = null;
            end if;
        end if;
        if p_mode = 'precheck' then return null; end if;
    end if;
    insert into public.class_memberships(class_id, student_id) values (p_class, p_student)
    on conflict (class_id, student_id) do update
        set removed_at = null, assigned_at = case when class_memberships.removed_at is not null
            then now() else class_memberships.assigned_at end returning id into v_membership;
    return v_membership;
end;
$$;

create or replace function public.admin_set_class_member(p_class_id uuid, p_student_id uuid, p_assign boolean, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
    c public.classes%rowtype;
    v_membership uuid;
begin
    perform private.lock_workspace_lifecycle();
    if auth.uid() is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_assign is null or length(trim(coalesce(p_reason, ''))) = 0 then
        raise exception 'Assignment and reason are required' using errcode = '22023';
    end if;
    if not private.has_role(p_student_id, 'student') or not exists (select from public.profiles
        where user_id = p_student_id and status = 'active') then
        raise exception 'Active student account required' using errcode = '22023';
    end if;
    if p_assign then
        v_membership := private.class_admission(p_class_id, p_student_id, 'manual');
    else
        select * into c from public.classes where id = p_class_id;
        if c.organization_id is not null then
            perform 1 from public.organizations where id = c.organization_id for update;
        end if;
        perform 1 from public.profiles where user_id = p_student_id for update;
        update public.class_memberships set removed_at = now()
        where class_id = p_class_id and student_id = p_student_id and removed_at is null returning id into v_membership;
        if not found then raise exception 'Class membership not found' using errcode = 'P0002'; end if;

        if c.workspace_type = 'organization' then
            -- Roles here are scoped: a teacher or manager in a different org is unrelated.
            perform 1 from public.organization_members where organization_id = c.organization_id
                and user_id = p_student_id and removed_at is null and join_source = 'key' and not is_manager for update;
            if found and not exists (select from public.class_memberships cm join public.classes other on other.id = cm.class_id
                where cm.student_id = p_student_id and cm.removed_at is null and other.organization_id = c.organization_id)
                and not exists (select from public.class_teachers ct join public.classes taught on taught.id = ct.class_id
                    where ct.teacher_id = p_student_id and taught.organization_id = c.organization_id) then
                perform public.admin_set_organization_member(c.organization_id, p_student_id, false, p_reason);
            end if;
        else
            update public.subscription_members sm set removed_at = now() from public.subscriptions s
            where sm.subscription_id = s.id and sm.user_id = p_student_id and sm.removed_at is null
              and s.owner_type = 'account' and s.owner_id <> p_student_id
              and (s.owner_id = c.personal_owner_id or (c.workspace_type = 'legacy' and exists (
                  select from public.class_teachers ct where ct.class_id = c.id and ct.teacher_id = s.owner_id)))
              and not exists (select from public.class_memberships cm join public.classes other on other.id = cm.class_id
                  where cm.student_id = p_student_id and cm.removed_at is null and (other.personal_owner_id = s.owner_id
                      or (other.workspace_type = 'legacy' and exists (select from public.class_teachers ct
                          where ct.class_id = other.id and ct.teacher_id = s.owner_id))));
        end if;
    end if;
    insert into public.audit_events(actor_id, action, object_type, object_id, result, reason, details)
    values (auth.uid(), case when p_assign then 'class_student_assigned' else 'class_student_removed' end,
        'class_membership', v_membership::text, 'success', p_reason,
        jsonb_build_object('class_id', p_class_id, 'student_id', p_student_id));
end;
$$;

create or replace function public.server_complete_registration(
    p_user_id uuid, p_username text, p_display_name text, p_email text,
    p_primary_role public.app_role, p_key_code text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
    k public.registration_keys%rowtype;
begin
    perform private.lock_workspace_lifecycle();
    if auth.role() is distinct from 'service_role' then
        raise exception 'Server registration role required' using errcode = '42501';
    end if;
    if p_user_id is null or p_username is null or p_username !~ '^[a-z0-9._-]{3,40}$'
       or length(trim(coalesce(p_display_name, ''))) not between 1 and 80
       or p_primary_role is null or p_primary_role not in ('teacher', 'student') then
        raise exception 'Invalid registration details' using errcode = '22023';
    end if;
    if p_primary_role = 'teacher' then
        if p_email is null or p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or p_email ~* '@app\.zentrix$' then
            raise exception 'Open accounts require a real email address' using errcode = '22023';
        end if;
    elsif p_email is not null then
        raise exception 'Unified accounts do not use an email' using errcode = '22023';
    end if;
    if exists (select from public.profiles where username = p_username) then
        raise exception 'Username is already taken' using errcode = '22023';
    end if;
    if p_email is not null and exists (select from public.profiles where lower(email) = lower(p_email)) then
        raise exception 'Email is already registered' using errcode = '22023';
    end if;
    if p_primary_role = 'student' then
        k := private.lock_registration_key(p_key_code);
        perform private.class_admission(k.class_id, p_user_id, 'precheck');
    elsif exists (select from public.trial_grants where email = lower(p_email)) then
        raise exception 'This email has already used a trial' using errcode = '55000';
    end if;
    insert into public.profiles(user_id, username, display_name, role, status, must_change_password, email, role_activated)
    values (p_user_id, p_username, trim(p_display_name), p_primary_role, 'active', false, lower(p_email), false);
    insert into public.role_activations(user_id, role, key_code, class_id)
    values (p_user_id, p_primary_role, k.code, k.class_id);
    insert into public.audit_events(actor_id, action, object_type, object_id, result, details)
    values (null, 'account_registered', 'profile', p_user_id::text, 'success',
        jsonb_build_object('username', p_username, 'role', p_primary_role, 'class_id', k.class_id, 'activation_required', true));
    return jsonb_build_object('profile_id', p_user_id, 'role', p_primary_role, 'activation_required', true, 'class_id', k.class_id);
end;
$$;

create or replace function public.server_activate_role(
    p_user_id uuid, p_role public.app_role, p_confirmation jsonb default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
    a public.role_activations%rowtype;
    k public.registration_keys%rowtype;
    v_trial_end timestamptz;
    v_email text;
    v_subscription uuid;
    v_details jsonb;
    v_class public.classes%rowtype;
    v_preview jsonb;
begin
    perform private.lock_workspace_lifecycle();
    if auth.role() is distinct from 'service_role' then
        raise exception 'Server activation role required' using errcode = '42501';
    end if;
    if p_user_id is null or p_role is null or p_role not in ('student', 'teacher') then
        raise exception 'Invalid role activation' using errcode = '22023';
    end if;
    -- Serialized against disable, role edits and subscription grants.
    select email into v_email from public.profiles where user_id = p_user_id and status = 'active' for update;
    if not found then raise exception 'Account is not active' using errcode = '42501'; end if;
    select * into a from public.role_activations where user_id = p_user_id and role = p_role for update;
    if a.activated_at is not null or private.has_role(p_user_id, p_role) then
        update public.role_activations set activated_at = coalesce(activated_at, now())
        where user_id = p_user_id and role = p_role;
        return jsonb_build_object('role', p_role, 'already_active', true);
    end if;
    if a.user_id is null then raise exception 'Role activation is not available' using errcode = 'P0002'; end if;
    if p_role = 'student' then
        k := private.lock_registration_key(a.key_code);
        if k.class_id is distinct from a.class_id then
            raise exception 'Registration key is invalid' using errcode = '22023';
        end if;
        -- The lifecycle lock is already held. A class share lock also stabilizes
        -- the displayed name until admission commits.
        select * into strict v_class from public.classes where id = k.class_id for share;
        if v_class.workspace_type = 'organization' then
            perform 1 from public.organizations where id = v_class.organization_id for update;
            -- Separate statement after the locks: see any changes committed while waiting.
            v_preview := public.server_preview_student_activation(p_user_id);
            if v_preview is null or p_confirmation is distinct from v_preview then
                raise exception '入班或授权信息已变化，请刷新页面后重新确认。' using errcode = 'P0409';
            end if;
        elsif p_confirmation is not null then
            raise exception '入班信息已变化，请刷新页面后重新确认。' using errcode = 'P0409';
        end if;
        perform private.class_admission(k.class_id, p_user_id, 'key');
        update public.registration_keys set used_count = used_count + 1 where id = k.id;
        v_details := jsonb_build_object('role', 'student', 'class_id', k.class_id);
    else
        -- Preserve a provisioned subscription, including a manual pause or a
        -- period that has naturally elapsed but has not been explicitly closed.
        select id into v_subscription from public.subscriptions
        where owner_type = 'account' and owner_id = p_user_id
          and status in ('active', 'trial', 'paused') for update;
        if not found then
            if v_email is null or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or v_email ~* '@app\.zentrix$' then
                raise exception 'Open accounts require a real email address' using errcode = '22023';
            end if;
            if exists (select from public.trial_grants where email = lower(v_email)) then
                raise exception 'This email has already used a trial' using errcode = '55000';
            end if;
            v_trial_end := now() + interval '7 days';
            insert into public.trial_grants(email, user_id, started_at, expires_at)
            values (lower(v_email), p_user_id, now(), v_trial_end);
            insert into public.subscriptions(owner_type, owner_id, plan_code, status, billing_cycle, source, started_at, current_period_end)
            values ('account', p_user_id, 'standard', 'trial', 'manual', 'trial', now(), v_trial_end) returning id into v_subscription;
            insert into public.subscription_members(subscription_id, user_id) values (v_subscription, p_user_id);
            perform public.server_sync_account_pause(p_user_id);
        end if;
        v_details := jsonb_build_object('role', 'teacher', 'trial_expires_at', v_trial_end);
    end if;
    update public.role_activations set activated_at = now() where user_id = p_user_id and role = p_role;
    update public.profiles set role = p_role, role_activated = true, updated_at = now() where user_id = p_user_id;
    insert into public.user_roles(user_id, role) values (p_user_id, p_role) on conflict do nothing;
    insert into public.audit_events(actor_id, action, object_type, object_id, result, details)
    values (null, 'role_activated', 'profile', p_user_id::text, 'success', v_details);
    if p_role = 'teacher' then
        return jsonb_build_object('role', p_role, 'subscription_id', v_subscription,
            'trial_expires_at', v_trial_end, 'already_active', false);
    end if;
    return v_details || jsonb_build_object('already_active', false);
end;
$$;
