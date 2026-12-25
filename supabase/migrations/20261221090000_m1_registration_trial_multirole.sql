-- M1: 多角色模型、自助注册、7 天试用、注册 Key、试用席位与执行配额、注册限流。
-- 依赖 20261220120000_subscriptions_and_payments（plans/subscriptions/payment_orders）。

-- ------------------------------------------------------------------ 账号与多角色

alter table public.profiles
    add column email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');

create unique index profiles_email_unique_idx on public.profiles (lower(email)) where email is not null;

alter table public.profiles
    add column role_activated boolean not null default true;

create table public.user_roles (
    user_id uuid not null references public.profiles (user_id) on delete cascade,
    role public.app_role not null,
    granted_at timestamptz not null default now(),
    granted_by uuid references public.profiles (user_id) on delete set null,
    primary key (user_id, role)
);

insert into public.user_roles (user_id, role)
select p.user_id, p.role from public.profiles p
on conflict (user_id, role) do nothing;

create or replace function private.sync_primary_user_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if new.role_activated then
        insert into public.user_roles (user_id, role)
        values (new.user_id, new.role)
        on conflict (user_id, role) do nothing;
    end if;
    return new;
end;
$$;

revoke all on function private.sync_primary_user_role() from public, anon, authenticated;
create trigger profiles_sync_primary_user_role
after insert or update of role, role_activated on public.profiles
for each row execute function private.sync_primary_user_role();

alter table public.user_roles enable row level security;
revoke all on public.user_roles from anon, authenticated;
grant select, insert, update, delete on public.user_roles to service_role;

alter table public.execution_runs
    add column max_runtime_seconds integer not null default 60
        check (max_runtime_seconds between 1 and 60);

-- ------------------------------------------------------------------ 试用 / 席位 / 注册 Key / 限流

create table public.trial_grants (
    id uuid primary key default gen_random_uuid(),
    email text not null unique check (email = lower(email) and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
    user_id uuid not null unique references public.profiles (user_id) on delete restrict,
    started_at timestamptz not null default now(),
    expires_at timestamptz not null
);

create table public.subscription_members (
    subscription_id uuid not null references public.subscriptions (id) on delete cascade,
    user_id uuid not null references public.profiles (user_id) on delete restrict,
    created_at timestamptz not null default now(),
    removed_at timestamptz,
    primary key (subscription_id, user_id)
);

create index subscription_members_user_idx on public.subscription_members (user_id) where removed_at is null;

insert into public.subscription_members (subscription_id, user_id)
select s.id, s.owner_id
from public.subscriptions s
where s.owner_type = 'account'::public.subscription_owner_type
on conflict (subscription_id, user_id) do nothing;

create table public.registration_keys (
    id uuid primary key default gen_random_uuid(),
    class_id uuid not null references public.classes (id) on delete restrict,
    created_by uuid not null references public.profiles (user_id) on delete restrict,
    code text not null unique check (code ~ '^[A-Z0-9]{6,16}$'),
    max_uses integer not null default 50 check (max_uses between 1 and 500),
    used_count integer not null default 0 check (used_count >= 0),
    expires_at timestamptz,
    revoked_at timestamptz,
    created_at timestamptz not null default now()
);

create index registration_keys_class_idx on public.registration_keys (class_id, created_at desc);

create table public.role_activations (
    user_id uuid not null references public.profiles (user_id) on delete cascade,
    role public.app_role not null check (role in ('student'::public.app_role, 'teacher'::public.app_role)),
    key_code text,
    class_id uuid references public.classes (id) on delete restrict,
    activated_at timestamptz,
    created_at timestamptz not null default now(),
    primary key (user_id, role)
);

create table public.pending_registrations (
    user_id uuid primary key references auth.users (id) on delete cascade,
    username text not null check (username ~ '^[a-z0-9._-]{3,40}$'),
    display_name text not null check (length(trim(display_name)) between 1 and 80),
    email text not null check (email = lower(email) and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
    primary_role public.app_role not null check (primary_role in ('student'::public.app_role, 'teacher'::public.app_role)),
    key_code text,
    created_at timestamptz not null default now()
);

create index pending_registrations_username_idx on public.pending_registrations (username);
create index pending_registrations_email_idx on public.pending_registrations (email);

create table public.registration_rate_limits (
    ip text primary key,
    window_started_at timestamptz not null default now(),
    attempts integer not null default 0
);

alter table public.trial_grants enable row level security;
alter table public.subscription_members enable row level security;
alter table public.registration_keys enable row level security;
alter table public.pending_registrations enable row level security;
alter table public.role_activations enable row level security;
alter table public.registration_rate_limits enable row level security;

revoke all on public.trial_grants, public.subscription_members, public.registration_keys, public.registration_rate_limits, public.pending_registrations, public.role_activations
    from anon, authenticated;
grant select, insert, update, delete on public.trial_grants, public.subscription_members, public.registration_keys, public.registration_rate_limits, public.pending_registrations, public.role_activations
    to service_role;

alter table public.subscriptions drop constraint subscriptions_source_check;
alter table public.subscriptions add constraint subscriptions_source_check
    check (source in ('manual', 'provider', 'legacy', 'trial'));

-- ------------------------------------------------------------------ 多角色辅助函数

create or replace function private.has_role(p_user_id uuid, p_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from public.user_roles r
        where r.user_id = p_user_id and r.role = p_role
    );
$$;

revoke all on function private.has_role(uuid, public.app_role) from public, anon, authenticated;

create or replace function private.user_is_trial(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.subscription_members sm
        join public.subscriptions s on s.id = sm.subscription_id
        where sm.user_id = p_user_id
          and sm.removed_at is null
          and s.status = 'trial'::public.subscription_status
          and (s.current_period_end is null or s.current_period_end > now())
    );
$$;

revoke all on function private.user_is_trial(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------------ 现有函数：多角色化

-- from 20261115130631_moderator_admin_storage.sql
create or replace function private.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select private.has_live_auth_session() and exists (
        select 1 from public.profiles p
        where p.user_id = (select auth.uid())
          and private.has_role(p.user_id, 'admin'::public.app_role)
          and p.status = 'active'::public.account_status
          and not p.must_change_password
    );
$$;

-- from 20261115130631_moderator_admin_storage.sql
create or replace function private.is_active_teacher()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select private.has_live_auth_session() and exists (
        select 1 from public.profiles p
        where p.user_id = (select auth.uid())
          and private.has_role(p.user_id, 'teacher'::public.app_role)
          and p.status = 'active'::public.account_status
          and not p.must_change_password
    );
$$;

-- from 20261115130631_moderator_admin_storage.sql
create or replace function private.has_class_role(p_class_id uuid, p_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select private.has_live_auth_session() and exists (
        select 1
        from public.profiles p
        where p.user_id = (select auth.uid())
          and private.has_role(p.user_id, p_role)
          and p.status = 'active'::public.account_status
          and not p.must_change_password
          and (
              (p_role = 'student'::public.app_role and exists (
                  select 1 from public.class_memberships m
                  where m.class_id = p_class_id and m.student_id = p.user_id and m.removed_at is null
              ))
              or (p_role = 'teacher'::public.app_role and exists (
                  select 1 from public.class_teachers t
                  where t.class_id = p_class_id and t.teacher_id = p.user_id
              ))
          )
    );
$$;

-- from 20261115131445_moderator_management.sql
create or replace function public.admin_set_class_teacher(p_class_id uuid, p_teacher_id uuid, p_assign boolean, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'A reason is required' using errcode = '22023'; end if;
    if p_assign then
        if not exists (select 1 from public.profiles p where p.user_id = p_teacher_id and private.has_role(p.user_id, 'teacher'::public.app_role) and p.status = 'active'::public.account_status) then
            raise exception 'Active teacher account required' using errcode = '22023';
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

-- from 20261115131445_moderator_management.sql
create or replace function public.admin_set_class_member(p_class_id uuid, p_student_id uuid, p_assign boolean, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_membership_id uuid;
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'A reason is required' using errcode = '22023'; end if;
    if not exists (select 1 from public.profiles p where p.user_id = p_student_id and private.has_role(p.user_id, 'student'::public.app_role) and p.status = 'active'::public.account_status) then
        raise exception 'Active student account required' using errcode = '22023';
    end if;
    if p_assign then
        insert into public.class_memberships (class_id, student_id)
        values (p_class_id, p_student_id)
        on conflict (class_id, student_id) do update set removed_at = null
        returning id into v_membership_id;
    else
        update public.class_memberships set removed_at = now()
        where class_id = p_class_id and student_id = p_student_id and removed_at is null
        returning id into v_membership_id;
    end if;
    if v_membership_id is null then raise exception 'Class membership not found' using errcode = 'P0002'; end if;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values ((select auth.uid()), case when p_assign then 'class_student_assigned' else 'class_student_removed' end,
        'class_membership', v_membership_id::text, 'success', p_reason, jsonb_build_object('class_id', p_class_id, 'student_id', p_student_id));
end;
$$;

-- from 20261215120000_admin_account_guards.sql
create or replace function public.admin_set_user_status(p_user_id uuid, p_status public.account_status, p_reason text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_affected integer;
    v_target_role public.app_role;
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_user_id = (select auth.uid()) or length(trim(coalesce(p_reason, ''))) = 0 then
        raise exception 'A reason is required and the current administrator cannot disable itself' using errcode = '22023';
    end if;

    select p.role into v_target_role from public.profiles p where p.user_id = p_user_id;
    if not found then raise exception 'Account not found' using errcode = 'P0002'; end if;
    if private.has_role(p_user_id, 'admin'::public.app_role) then
        raise exception 'Administrators can only reset each other''s passwords' using errcode = '42501';
    end if;

    if p_status = 'disabled'::public.account_status
       and not exists (
           select 1
           from public.profiles p
           where private.has_role(p.user_id, 'admin'::public.app_role)
             and p.status = 'active'::public.account_status
             and p.user_id <> p_user_id
       ) then
        raise exception 'Cannot disable the last active administrator' using errcode = '22023';
    end if;

    update public.profiles set status = p_status, updated_at = now() where user_id = p_user_id;
    if not found then raise exception 'Account not found' using errcode = 'P0002'; end if;
    delete from auth.sessions where user_id = p_user_id;
    get diagnostics v_affected = row_count;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values ((select auth.uid()), case when p_status = 'disabled'::public.account_status then 'account_disabled' else 'account_enabled' end,
        'profile', p_user_id::text, 'success', p_reason, jsonb_build_object('revoked_sessions', v_affected));
    return v_affected;
end;
$$;

-- from 20261211130000_fix_lesson_check_run_student_scope.sql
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
         and private.has_role(p.user_id, 'student'::public.app_role)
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

-- from 20261129163559_pause_pytest_mode.sql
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
        raise exception 'Student, task, class arrangement, or submission window is unavailable' using errcode = '42501';
    end if;
    if not exists (
        select 1 from public.managed_environments e
        where e.environment_key = v_environment_key and e.status = 'active'
    ) then
        raise exception 'Task environment is not active' using errcode = '55000';
    end if;

    select t.test_config into v_test_config from public.tasks t where t.id = p_task_id;
    if coalesce(v_test_config ->> 'mode', 'io') = 'pytest' then
        raise exception 'Pytest tasks are temporarily disabled' using errcode = '55000';
    end if;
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

-- from 20261129143251_one_shot_run_queue.sql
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

    if private.user_is_trial(p_student_id) then
        if v_active >= 1 or exists (
            select 1 from public.lesson_check_runs r
            where r.student_id = p_student_id
              and r.status in ('queued'::public.run_status, 'running'::public.run_status)
        ) then
            raise exception 'Trial concurrency limit reached' using errcode = '55000';
        end if;
        if (select count(*) from public.execution_runs r
            where r.student_id = p_student_id and r.created_at >= now() - interval '24 hours')
           + (select count(*) from public.lesson_check_runs r
            where r.student_id = p_student_id and r.created_at >= now() - interval '24 hours') >= 10 then
            raise exception 'Trial daily run limit reached' using errcode = '55000';
        end if;
    end if;

    insert into public.execution_runs (student_id, offering_id, task_id, environment_key, idempotency_key, document, cell_index, max_runtime_seconds)
    values (p_student_id, p_offering_id, p_task_id, v_environment_key, p_idempotency_key, p_document, p_cell_index,
            case when private.user_is_trial(p_student_id) then 15 else 60 end)
    returning id into v_run_id;
    return v_run_id;
end;
$$;

-- from 20261211130000_fix_lesson_check_run_student_scope.sql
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

    if private.user_is_trial(p_student_id) then
        if v_in_flight >= 1 or exists (
            select 1 from public.execution_runs r
            where r.student_id = p_student_id
              and r.status in ('queued'::public.run_status, 'running'::public.run_status)
        ) then
            raise exception 'Trial concurrency limit reached' using errcode = '55000';
        end if;
        if (select count(*) from public.execution_runs r
            where r.student_id = p_student_id and r.created_at >= now() - interval '24 hours')
           + (select count(*) from public.lesson_check_runs r
            where r.student_id = p_student_id and r.created_at >= now() - interval '24 hours') >= 10 then
            raise exception 'Trial daily run limit reached' using errcode = '55000';
        end if;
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

-- from 20261129143251_one_shot_run_queue.sql
drop function public.executor_claim_next_run(text);

create or replace function public.executor_claim_next_run(p_node_key text)
returns table (
    run_id uuid,
    student_id uuid,
    offering_id uuid,
    task_id uuid,
    environment_key text,
    document jsonb,
    cell_index integer,
    max_runtime_seconds integer,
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
    select r.id, r.student_id, r.offering_id, r.task_id, r.environment_key, r.document, r.cell_index, r.max_runtime_seconds, e.image_digest
    from public.execution_runs r
    join public.managed_environments e on e.environment_key = r.environment_key
    where r.id = v_run_id;
end;
$$;

drop function public.get_my_profile();

create or replace function public.get_my_profile()
returns table (
    user_id uuid,
    username text,
    display_name text,
    role public.app_role,
    roles public.app_role[],
    status public.account_status,
    must_change_password boolean
)
language sql
stable
security definer
set search_path = ''
as $$
    select p.user_id,
           p.username,
           p.display_name,
           p.role,
           coalesce(
               array_agg(r.role order by r.role) filter (where r.role is not null),
               case when p.role_activated then array[p.role] else array[]::public.app_role[] end
           ) as roles,
           p.status,
           p.must_change_password
    from public.profiles p
    left join public.user_roles r on r.user_id = p.user_id
    where p.user_id = (select auth.uid())
      and private.has_live_auth_session()
    group by p.user_id;
$$;

revoke all on function public.get_my_profile() from public, anon, authenticated;
grant execute on function public.get_my_profile() to authenticated;

create or replace function public.get_my_entitlement()
returns table (
    plan_code text,
    plan_name text,
    status public.subscription_status,
    billing_cycle public.billing_cycle,
    source text,
    current_period_end timestamptz,
    cancel_at_period_end boolean,
    seat_limit integer,
    features jsonb,
    read_only boolean,
    subscription_id uuid
)
language sql
stable
security definer
set search_path = ''
as $$
    with chosen as (
        select candidates.*
        from (
            select s.*, 1 as priority
            from public.organization_members m
            join public.subscriptions s
              on s.owner_type = 'organization'::public.subscription_owner_type
             and s.owner_id = m.organization_id
            where m.user_id = (select auth.uid())
              and s.status in ('trial'::public.subscription_status, 'active'::public.subscription_status, 'paused'::public.subscription_status)
            union all
            select s.*, 2 as priority
            from public.subscription_members sm
            join public.subscriptions s on s.id = sm.subscription_id
            where sm.user_id = (select auth.uid())
              and sm.removed_at is null
              and s.status in ('trial'::public.subscription_status, 'active'::public.subscription_status, 'paused'::public.subscription_status)
            union all
            select s.*, 3 as priority
            from public.subscriptions s
            where s.owner_type = 'account'::public.subscription_owner_type
              and s.owner_id = (select auth.uid())
              and s.status in ('trial'::public.subscription_status, 'active'::public.subscription_status, 'paused'::public.subscription_status)
        ) candidates
        order by priority, created_at desc
        limit 1
    )
    select
        coalesce(p.code, 'standard'),
        coalesce(p.name, '标准授权'),
        coalesce(s.status, 'active'::public.subscription_status),
        coalesce(s.billing_cycle, 'manual'::public.billing_cycle),
        coalesce(s.source, 'legacy'),
        s.current_period_end,
        coalesce(s.cancel_at_period_end, false),
        coalesce(p.seat_limit, 8),
        coalesce(p.features, '[]'::jsonb),
        case
            when s.id is null then false
            when s.status in ('expired'::public.subscription_status, 'cancelled'::public.subscription_status) then true
            when s.status = 'paused'::public.subscription_status then true
            when s.current_period_end is not null and s.current_period_end <= now() then true
            else false
        end,
        s.id
    from (select 1) as anchor
    left join chosen s on true
    left join public.plans p on p.code = s.plan_code;
$$;

-- ------------------------------------------------------------------ 注册 Key 管理（教师侧）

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
    if (select auth.uid()) is null or not private.has_class_role(p_class_id, 'teacher'::public.app_role) then
        raise exception 'Class teacher required' using errcode = '42501';
    end if;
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

revoke all on function public.teacher_create_registration_key(uuid, text, integer, timestamptz) from public, anon, authenticated;
grant execute on function public.teacher_create_registration_key(uuid, text, integer, timestamptz) to authenticated;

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
    if (select auth.uid()) is null or not private.has_class_role(v_class_id, 'teacher'::public.app_role) then
        raise exception 'Class teacher required' using errcode = '42501';
    end if;
    update public.registration_keys k
    set revoked_at = coalesce(k.revoked_at, now())
    where k.id = p_key_id;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
    values ((select auth.uid()), 'registration_key_revoked', 'registration_key', p_key_id::text, 'success',
        jsonb_build_object('class_id', v_class_id));
end;
$$;

revoke all on function public.teacher_revoke_registration_key(uuid) from public, anon, authenticated;
grant execute on function public.teacher_revoke_registration_key(uuid) to authenticated;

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
    where private.is_active_teacher()
    order by k.created_at desc;
$$;

revoke all on function public.teacher_list_registration_keys() from public, anon, authenticated;
grant execute on function public.teacher_list_registration_keys() to authenticated;

-- ------------------------------------------------------------------ 注册落库（service_role）

create or replace function public.server_complete_registration(
    p_user_id uuid,
    p_username text,
    p_display_name text,
    p_email text,
    p_primary_role public.app_role,
    p_key_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_key public.registration_keys%rowtype;
    v_class_id uuid;
    v_sub_id uuid;
    v_seat_limit integer;
    v_seats integer;
begin
    if coalesce(auth.role(), '') <> 'service_role' then
        raise exception 'Server registration role required' using errcode = '42501';
    end if;
    if p_user_id is null
       or p_username is null or p_username !~ '^[a-z0-9._-]{3,40}$'
       or p_display_name is null or length(trim(p_display_name)) not between 1 and 80 then
        raise exception 'Invalid registration details' using errcode = '22023';
    end if;
    if p_primary_role not in ('student'::public.app_role, 'teacher'::public.app_role) then
        raise exception 'Invalid registration role' using errcode = '22023';
    end if;
    if p_primary_role = 'teacher'::public.app_role then
        if p_email is null or p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or p_email ~* '@app\.zentrix$' then
            raise exception 'Open accounts require a real email address' using errcode = '22023';
        end if;
    elsif p_email is not null then
        raise exception 'Unified accounts do not use an email' using errcode = '22023';
    end if;
    if exists (select 1 from public.profiles where username = p_username) then
        raise exception 'Username is already taken' using errcode = '22023';
    end if;
    if p_email is not null and exists (select 1 from public.profiles where lower(email) = lower(p_email)) then
        raise exception 'Email is already registered' using errcode = '22023';
    end if;

    if p_primary_role = 'teacher'::public.app_role then
        if exists (select 1 from public.trial_grants where lower(email) = lower(p_email)) then
            raise exception 'This email has already used a trial' using errcode = '55000';
        end if;

        insert into public.profiles (user_id, username, display_name, role, status, must_change_password, email, role_activated)
        values (p_user_id, p_username, trim(p_display_name), 'teacher'::public.app_role, 'active'::public.account_status, false, lower(p_email), false);
        insert into public.role_activations (user_id, role) values (p_user_id, 'teacher'::public.app_role);
    else
        if p_key_code is null or p_key_code !~ '^[A-Z0-9]{6,16}$' then
            raise exception 'A valid registration key is required' using errcode = '22023';
        end if;

        select * into v_key from public.registration_keys k where k.code = p_key_code for update;
        if not found then
            raise exception 'Registration key is invalid' using errcode = '22023';
        end if;
        if v_key.revoked_at is not null then
            raise exception 'Registration key has been revoked' using errcode = '22023';
        end if;
        if v_key.expires_at is not null and v_key.expires_at <= now() then
            raise exception 'Registration key has expired' using errcode = '22023';
        end if;
        if v_key.used_count >= v_key.max_uses then
            raise exception 'Registration key has no remaining uses' using errcode = '22023';
        end if;

        v_class_id := v_key.class_id;
        select s.id, p.seat_limit into v_sub_id, v_seat_limit
        from public.class_teachers ct
        join public.subscriptions s on s.owner_type = 'account'::public.subscription_owner_type and s.owner_id = ct.teacher_id
        join public.plans p on p.code = s.plan_code
        where ct.class_id = v_class_id
        order by (s.status in ('trial'::public.subscription_status, 'active'::public.subscription_status, 'paused'::public.subscription_status)) desc,
                 s.created_at desc
        limit 1;

        if v_sub_id is not null then
            select count(*) into v_seats
            from public.subscription_members sm
            where sm.subscription_id = v_sub_id and sm.removed_at is null;
            if v_seat_limit is not null and v_seats >= v_seat_limit then
                raise exception '班级席位已满（最多 % 个账号），请联系老师升级订阅', v_seat_limit using errcode = '55000';
            end if;
        end if;

        insert into public.profiles (user_id, username, display_name, role, status, must_change_password, email, role_activated)
        values (p_user_id, p_username, trim(p_display_name), 'student'::public.app_role, 'active'::public.account_status, false, null, false);
        insert into public.role_activations (user_id, role, key_code, class_id)
        values (p_user_id, 'student'::public.app_role, p_key_code, v_class_id);
    end if;

    insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
    values (null, 'account_registered', 'profile', p_user_id::text, 'success',
        jsonb_build_object('username', p_username, 'role', p_primary_role, 'class_id', v_class_id, 'activation_required', true));

    return jsonb_build_object(
        'profile_id', p_user_id,
        'role', p_primary_role,
        'activation_required', true,
        'class_id', v_class_id
    );
end;
$$;

revoke all on function public.server_complete_registration(uuid, text, text, text, public.app_role, text) from public, anon, authenticated;
grant execute on function public.server_complete_registration(uuid, text, text, text, public.app_role, text) to service_role;

create or replace function public.server_activate_role(
    p_user_id uuid,
    p_role public.app_role
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_activation public.role_activations%rowtype;
    v_key public.registration_keys%rowtype;
    v_class_id uuid;
    v_sub_id uuid;
    v_seat_limit integer;
    v_seats integer;
    v_trial_end timestamptz;
    v_email text;
begin
    if coalesce(auth.role(), '') <> 'service_role' then
        raise exception 'Server activation role required' using errcode = '42501';
    end if;
    if p_user_id is null or p_role not in ('student'::public.app_role, 'teacher'::public.app_role) then
        raise exception 'Invalid role activation' using errcode = '22023';
    end if;

    select * into v_activation
    from public.role_activations
    where user_id = p_user_id and role = p_role
    for update;

    if not found then
        if exists (select 1 from public.user_roles where user_id = p_user_id and role = p_role) then
            return jsonb_build_object('role', p_role, 'already_active', true);
        end if;
        raise exception 'Role activation is not available' using errcode = 'P0002';
    end if;
    if v_activation.activated_at is not null
       or exists (select 1 from public.user_roles where user_id = p_user_id and role = p_role) then
        update public.role_activations
        set activated_at = coalesce(activated_at, now())
        where user_id = p_user_id and role = p_role;
        return jsonb_build_object('role', p_role, 'already_active', true);
    end if;
    if not exists (
        select 1 from public.profiles
        where user_id = p_user_id and status = 'active'::public.account_status
    ) then
        raise exception 'Account is not active' using errcode = '42501';
    end if;

    if p_role = 'student'::public.app_role then
        if v_activation.key_code is null or v_activation.key_code !~ '^[A-Z0-9]{6,16}$' then
            raise exception 'A valid registration key is required' using errcode = '22023';
        end if;
        select * into v_key from public.registration_keys k where k.code = v_activation.key_code for update;
        if not found then
            raise exception 'Registration key is invalid' using errcode = '22023';
        end if;
        if v_key.revoked_at is not null then
            raise exception 'Registration key has been revoked' using errcode = '22023';
        end if;
        if v_key.expires_at is not null and v_key.expires_at <= now() then
            raise exception 'Registration key has expired' using errcode = '22023';
        end if;
        if v_key.used_count >= v_key.max_uses then
            raise exception 'Registration key has no remaining uses' using errcode = '22023';
        end if;

        v_class_id := v_key.class_id;
        select s.id, p.seat_limit into v_sub_id, v_seat_limit
        from public.class_teachers ct
        join public.subscriptions s on s.owner_type = 'account'::public.subscription_owner_type and s.owner_id = ct.teacher_id
        join public.plans p on p.code = s.plan_code
        where ct.class_id = v_class_id
        order by (s.status in ('trial'::public.subscription_status, 'active'::public.subscription_status, 'paused'::public.subscription_status)) desc,
                 s.created_at desc
        limit 1;

        if v_sub_id is not null then
            select count(*) into v_seats
            from public.subscription_members sm
            where sm.subscription_id = v_sub_id and sm.removed_at is null;
            if v_seat_limit is not null and v_seats >= v_seat_limit then
                raise exception '班级席位已满（最多 % 个账号），请联系老师升级订阅', v_seat_limit using errcode = '55000';
            end if;
        end if;

        insert into public.class_memberships (class_id, student_id)
        values (v_class_id, p_user_id);
        if v_sub_id is not null then
            insert into public.subscription_members (subscription_id, user_id)
            values (v_sub_id, p_user_id)
            on conflict (subscription_id, user_id) do update set removed_at = null;
        end if;
        update public.registration_keys k set used_count = k.used_count + 1 where k.id = v_key.id;
        update public.role_activations
        set activated_at = now(), class_id = v_class_id
        where user_id = p_user_id and role = 'student'::public.app_role;
        update public.profiles
        set role = 'student'::public.app_role, role_activated = true, updated_at = now()
        where user_id = p_user_id;
        insert into public.user_roles (user_id, role)
        values (p_user_id, 'student'::public.app_role)
        on conflict (user_id, role) do nothing;

        insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
        values (null, 'role_activated', 'profile', p_user_id::text, 'success',
            jsonb_build_object('role', 'student', 'class_id', v_class_id));
        return jsonb_build_object('role', 'student', 'class_id', v_class_id, 'already_active', false);
    end if;

    select email into v_email from public.profiles where user_id = p_user_id;
    if v_email is null or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or v_email ~* '@app\.zentrix$' then
        raise exception 'Open accounts require a real email address' using errcode = '22023';
    end if;
    if exists (select 1 from public.trial_grants where lower(email) = lower(v_email)) then
        raise exception 'This email has already used a trial' using errcode = '55000';
    end if;

    v_trial_end := now() + interval '7 days';
    insert into public.trial_grants (email, user_id, started_at, expires_at)
    values (lower(v_email), p_user_id, now(), v_trial_end);
    insert into public.subscriptions (owner_type, owner_id, plan_code, status, billing_cycle, source, started_at, current_period_end)
    values ('account'::public.subscription_owner_type, p_user_id, 'standard', 'trial'::public.subscription_status,
            'manual'::public.billing_cycle, 'trial', now(), v_trial_end)
    returning id into v_sub_id;
    insert into public.subscription_members (subscription_id, user_id) values (v_sub_id, p_user_id);
    update public.role_activations
    set activated_at = now()
    where user_id = p_user_id and role = 'teacher'::public.app_role;
    update public.profiles
    set role = 'teacher'::public.app_role, role_activated = true, updated_at = now()
    where user_id = p_user_id;
    insert into public.user_roles (user_id, role)
    values (p_user_id, 'teacher'::public.app_role)
    on conflict (user_id, role) do nothing;

    insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
    values (null, 'role_activated', 'profile', p_user_id::text, 'success',
        jsonb_build_object('role', 'teacher', 'trial_expires_at', v_trial_end));
    return jsonb_build_object('role', 'teacher', 'subscription_id', v_sub_id, 'trial_expires_at', v_trial_end, 'already_active', false);
end;
$$;

revoke all on function public.server_activate_role(uuid, public.app_role) from public, anon, authenticated;
grant execute on function public.server_activate_role(uuid, public.app_role) to service_role;

revoke all on function public.server_complete_registration(uuid, text, text, text, public.app_role, text) from public, anon, authenticated;
grant execute on function public.server_complete_registration(uuid, text, text, text, public.app_role, text) to service_role;

create or replace function public.server_consume_registration_attempt(
    p_ip text,
    p_limit integer default 5,
    p_window_seconds integer default 3600
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_ip text;
    v_now timestamptz := now();
    v_attempts integer;
begin
    if coalesce(auth.role(), '') <> 'service_role' then
        raise exception 'Server registration role required' using errcode = '42501';
    end if;
    if p_limit is null or p_limit < 1 or p_window_seconds is null or p_window_seconds < 1 then
        raise exception 'Invalid rate limit' using errcode = '22023';
    end if;
    v_ip := left(coalesce(nullif(trim(p_ip), ''), 'unknown'), 100);

    insert into public.registration_rate_limits as rrl (ip, window_started_at, attempts)
    values (v_ip, v_now, 1)
    on conflict (ip) do update set
        attempts = case
            when rrl.window_started_at <= v_now - make_interval(secs => p_window_seconds) then 1
            else rrl.attempts + 1
        end,
        window_started_at = case
            when rrl.window_started_at <= v_now - make_interval(secs => p_window_seconds) then v_now
            else rrl.window_started_at
        end
    returning rrl.attempts into v_attempts;

    return v_attempts <= p_limit;
end;
$$;

revoke all on function public.server_consume_registration_attempt(text, integer, integer) from public, anon, authenticated;
grant execute on function public.server_consume_registration_attempt(text, integer, integer) to service_role;

revoke all on function public.executor_claim_next_run(text) from public, anon, authenticated;
grant execute on function public.executor_claim_next_run(text) to service_role;

revoke all on function private.is_lesson_open_for(uuid, uuid, uuid) from public, anon, authenticated;
