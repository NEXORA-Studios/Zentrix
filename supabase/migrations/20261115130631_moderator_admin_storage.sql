create function private.has_live_auth_session()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_session_id text;
begin
    if (select auth.uid()) is null then
        return false;
    end if;
    v_session_id := (select auth.jwt()) ->> 'session_id';
    if v_session_id is null then
        return current_setting('request.jwt.claim.sub', true) is not null;
    end if;
    return exists (
        select 1 from auth.sessions s
        where s.id = v_session_id::uuid
          and s.user_id = (select auth.uid())
          and (s.not_after is null or s.not_after > now())
    );
exception when invalid_text_representation then
    return false;
end;
$$;

create or replace function private.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select private.has_live_auth_session() and exists (
        select 1 from public.profiles p
        where p.user_id = (select auth.uid())
          and p.status = 'active'::public.account_status
          and not p.must_change_password
    );
$$;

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
          and p.role = 'admin'::public.app_role
          and p.status = 'active'::public.account_status
          and not p.must_change_password
    );
$$;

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
          and p.role = 'teacher'::public.app_role
          and p.status = 'active'::public.account_status
          and not p.must_change_password
    );
$$;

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
          and p.role = p_role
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

create or replace function private.can_edit_course(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select private.is_active_admin()
        or (private.is_active_teacher() and exists (
            select 1
            from public.course_editors e
            where e.course_id = p_course_id and e.teacher_id = (select auth.uid())
        ));
$$;

create or replace function public.get_my_profile()
returns table (user_id uuid, username text, display_name text, role public.app_role, status public.account_status, must_change_password boolean)
language sql
stable
security definer
set search_path = ''
as $$
    select p.user_id, p.username, p.display_name, p.role, p.status, p.must_change_password
    from public.profiles p
    where p.user_id = (select auth.uid())
      and private.has_live_auth_session();
$$;

create function public.admin_revoke_user_sessions(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_deleted integer;
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_user_id = (select auth.uid()) then
        raise exception 'Use sign out to revoke the current administrator session' using errcode = '22023';
    end if;
    delete from auth.sessions s where s.user_id = p_user_id;
    get diagnostics v_deleted = row_count;
    return v_deleted;
end;
$$;

create function public.admin_review_course(p_version_id uuid, p_action text, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_course_id uuid;
    v_action text;
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_action not in ('approve', 'return') then
        raise exception 'Unsupported review action' using errcode = '22023';
    end if;
    if p_action = 'return' and length(trim(coalesce(p_reason, ''))) = 0 then
        raise exception 'A return reason is required' using errcode = '22023';
    end if;

    select v.course_id into v_course_id
    from public.course_versions v
    where v.id = p_version_id and v.status = 'in_review'::public.version_status
    for update;
    if v_course_id is null then
        raise exception 'Course version is not awaiting review' using errcode = '55000';
    end if;
    if not exists (select 1 from public.courses c where c.id = v_course_id and c.status = 'in_review'::public.course_status) then
        raise exception 'Course is not awaiting review' using errcode = '55000';
    end if;

    if p_action = 'approve' then
        update public.course_versions set status = 'published'::public.version_status, published_at = now() where id = p_version_id;
        update public.courses set status = 'published'::public.course_status, updated_at = now() where id = v_course_id;
        v_action := 'approved';
    else
        update public.course_versions set status = 'draft'::public.version_status, published_at = null where id = p_version_id;
        update public.courses set status = 'draft'::public.course_status, updated_at = now() where id = v_course_id;
        v_action := 'returned';
    end if;

    insert into public.course_review_events (course_id, version_id, actor_id, action, reason)
    values (v_course_id, p_version_id, (select auth.uid()), v_action, p_reason);
    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values ((select auth.uid()), 'course_review_' || v_action, 'course_version', p_version_id::text, 'success', p_reason, jsonb_build_object('course_id', v_course_id));
end;
$$;

create function public.admin_set_course_status(p_course_id uuid, p_status public.course_status, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_status not in ('withdrawn'::public.course_status, 'published'::public.course_status) or length(trim(coalesce(p_reason, ''))) = 0 then
        raise exception 'A reason and a supported course status are required' using errcode = '22023';
    end if;
    if not exists (select 1 from public.courses c where c.id = p_course_id and c.status in ('published'::public.course_status, 'withdrawn'::public.course_status)) then
        raise exception 'Only a published or withdrawn course may be changed' using errcode = '55000';
    end if;
    update public.courses set status = p_status, updated_at = now() where id = p_course_id;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason)
    values ((select auth.uid()), case when p_status = 'withdrawn'::public.course_status then 'course_withdrawn' else 'course_republished' end,
        'course', p_course_id::text, 'success', p_reason);
end;
$$;

create function public.admin_set_offering_status(p_offering_id uuid, p_status public.offering_status, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_class_id uuid;
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_status not in ('active'::public.offering_status, 'disabled'::public.offering_status) or length(trim(coalesce(p_reason, ''))) = 0 then
        raise exception 'A reason and a supported offering status are required' using errcode = '22023';
    end if;
    update public.class_course_offerings set status = p_status where id = p_offering_id returning class_id into v_class_id;
    if v_class_id is null then
        raise exception 'Course arrangement not found' using errcode = 'P0002';
    end if;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values ((select auth.uid()), case when p_status = 'disabled'::public.offering_status then 'offering_disabled' else 'offering_restored' end,
        'class_course_offering', p_offering_id::text, 'success', p_reason, jsonb_build_object('class_id', v_class_id));
end;
$$;

create table public.managed_environments (
    environment_key text primary key check (environment_key ~ '^[a-z0-9._-]{2,100}$'),
    display_name text not null check (length(trim(display_name)) between 1 and 160),
    category text not null check (category in ('python_basic', 'data_analysis')),
    python_version text not null,
    image_digest text not null,
    dependency_lock text not null,
    status text not null default 'unverified' check (status in ('unverified', 'active', 'retired')),
    created_by uuid not null references public.profiles(user_id) on delete restrict,
    created_at timestamptz not null default now(),
    retired_at timestamptz
);

create table public.execution_nodes (
    node_key text primary key check (node_key ~ '^[a-z0-9._-]{2,100}$'),
    display_name text not null,
    status text not null default 'unavailable' check (status in ('healthy', 'degraded', 'offline', 'unavailable')),
    endpoint text,
    image_digest text,
    cpu_capacity numeric(6, 2) not null default 0,
    memory_capacity_mib integer not null default 0,
    disk_capacity_mib integer not null default 0,
    cpu_used numeric(6, 2) not null default 0,
    memory_used_mib integer not null default 0,
    active_sessions integer not null default 0,
    active_tests integer not null default 0,
    last_heartbeat_at timestamptz,
    updated_at timestamptz not null default now(),
    check (cpu_capacity >= 0 and cpu_used >= 0 and memory_capacity_mib >= 0 and memory_used_mib >= 0 and disk_capacity_mib >= 0 and active_sessions >= 0 and active_tests >= 0)
);

create table public.runtime_settings (
    setting_key text primary key check (setting_key ~ '^[a-z0-9._-]{2,100}$'),
    setting_value jsonb not null check (jsonb_typeof(setting_value) in ('object', 'array', 'string', 'number', 'boolean')),
    description text not null default '',
    updated_by uuid references public.profiles(user_id) on delete restrict,
    updated_at timestamptz not null default now()
);

alter table public.managed_environments enable row level security;
alter table public.execution_nodes enable row level security;
alter table public.runtime_settings enable row level security;
revoke all on public.managed_environments, public.execution_nodes, public.runtime_settings from anon, authenticated;
grant select, insert, update on public.managed_environments, public.execution_nodes, public.runtime_settings to service_role;

grant usage on schema storage to authenticated;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
    ('course-content', 'course-content', false, 20971520, array['text/plain', 'text/markdown', 'application/json', 'text/csv', 'image/png', 'image/jpeg', 'image/webp', 'application/pdf']),
    ('learner-files', 'learner-files', false, 20971520, array['application/octet-stream', 'text/plain', 'text/csv', 'image/png', 'image/jpeg', 'image/webp', 'application/pdf']),
    ('submission-snapshots', 'submission-snapshots', false, 20971520, array['application/octet-stream', 'application/json', 'text/plain', 'text/csv', 'image/png', 'image/jpeg', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy course_content_read on storage.objects
for select to authenticated
using (
    bucket_id = 'course-content'
    and private.is_active_user()
    and case
        when (storage.foldername(name))[1] = 'course'
         and coalesce((storage.foldername(name))[2], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
         and (storage.foldername(name))[3] = 'lesson'
         and coalesce((storage.foldername(name))[4], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then private.is_active_admin()
          or private.can_edit_draft_version(((storage.foldername(name))[2])::uuid)
          or exists (
              select 1 from public.class_course_offerings o
              where o.course_version_id = ((storage.foldername(objects.name))[2])::uuid
                and private.can_access_offering(o.id)
                and private.is_lesson_open(o.id, ((storage.foldername(objects.name))[4])::uuid)
          )
        else false
    end
);

create policy course_content_insert_editors on storage.objects
for insert to authenticated
with check (
    bucket_id = 'course-content'
    and private.is_active_teacher()
    and case
        when (storage.foldername(name))[1] = 'course'
         and coalesce((storage.foldername(name))[2], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
         and (storage.foldername(name))[3] = 'lesson'
         and coalesce((storage.foldername(name))[4], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then private.can_edit_draft_version(((storage.foldername(name))[2])::uuid)
          and exists (select 1 from public.lessons l where l.id = ((storage.foldername(name))[4])::uuid and l.course_version_id = ((storage.foldername(name))[2])::uuid)
        else false
    end
);

create policy course_content_update_editors on storage.objects
for update to authenticated
using (
    bucket_id = 'course-content'
    and private.is_active_teacher()
    and case when (storage.foldername(name))[1] = 'course'
        and coalesce((storage.foldername(name))[2], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        and (storage.foldername(name))[3] = 'lesson'
        and coalesce((storage.foldername(name))[4], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then private.can_edit_draft_version(((storage.foldername(name))[2])::uuid)
          and exists (select 1 from public.lessons l where l.id = ((storage.foldername(name))[4])::uuid and l.course_version_id = ((storage.foldername(name))[2])::uuid)
        else false end
)
with check (
    bucket_id = 'course-content'
    and private.is_active_teacher()
    and case when (storage.foldername(name))[1] = 'course'
        and coalesce((storage.foldername(name))[2], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        and (storage.foldername(name))[3] = 'lesson'
        and coalesce((storage.foldername(name))[4], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then private.can_edit_draft_version(((storage.foldername(name))[2])::uuid)
          and exists (select 1 from public.lessons l where l.id = ((storage.foldername(name))[4])::uuid and l.course_version_id = ((storage.foldername(name))[2])::uuid)
        else false end
);

create policy course_content_delete_editors on storage.objects
for delete to authenticated
using (
    bucket_id = 'course-content'
    and private.is_active_teacher()
    and case when (storage.foldername(name))[1] = 'course'
        and coalesce((storage.foldername(name))[2], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        and (storage.foldername(name))[3] = 'lesson'
        and coalesce((storage.foldername(name))[4], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then private.can_edit_draft_version(((storage.foldername(name))[2])::uuid)
          and exists (select 1 from public.lessons l where l.id = ((storage.foldername(name))[4])::uuid and l.course_version_id = ((storage.foldername(name))[2])::uuid)
        else false end
);

create policy learner_files_read_related on storage.objects
for select to authenticated
using (
    bucket_id = 'learner-files'
    and private.is_active_user()
    and case
        when (storage.foldername(name))[1] = 'learner'
         and coalesce((storage.foldername(name))[2], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
         and coalesce((storage.foldername(name))[3], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then (
            ((storage.foldername(name))[2])::uuid = (select auth.uid())
            and private.can_access_offering(((storage.foldername(name))[3])::uuid)
        ) or private.has_class_role(
            (select o.class_id from public.class_course_offerings o where o.id = ((storage.foldername(objects.name))[3])::uuid),
            'teacher'::public.app_role
        ) or private.is_active_admin()
        else false
    end
);

create policy learner_files_insert_owner on storage.objects
for insert to authenticated
with check (
    bucket_id = 'learner-files'
    and private.is_active_user()
    and case
        when (storage.foldername(name))[1] = 'learner'
         and coalesce((storage.foldername(name))[2], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
         and coalesce((storage.foldername(name))[3], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then ((storage.foldername(name))[2])::uuid = (select auth.uid())
             and private.can_run_offering(((storage.foldername(name))[3])::uuid)
        else false
    end
);

create policy learner_files_update_owner on storage.objects
for update to authenticated
using (
    bucket_id = 'learner-files'
    and private.is_active_user()
    and case when (storage.foldername(name))[1] = 'learner'
        and coalesce((storage.foldername(name))[2], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        and coalesce((storage.foldername(name))[3], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then ((storage.foldername(name))[2])::uuid = (select auth.uid()) and private.can_run_offering(((storage.foldername(name))[3])::uuid)
        else false end
)
with check (
    bucket_id = 'learner-files'
    and private.is_active_user()
    and case when (storage.foldername(name))[1] = 'learner'
        and coalesce((storage.foldername(name))[2], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        and coalesce((storage.foldername(name))[3], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then ((storage.foldername(name))[2])::uuid = (select auth.uid()) and private.can_run_offering(((storage.foldername(name))[3])::uuid)
        else false end
);

create policy learner_files_delete_owner on storage.objects
for delete to authenticated
using (
    bucket_id = 'learner-files'
    and private.is_active_user()
    and case when (storage.foldername(name))[1] = 'learner'
        and coalesce((storage.foldername(name))[2], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        and coalesce((storage.foldername(name))[3], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then ((storage.foldername(name))[2])::uuid = (select auth.uid()) and private.can_run_offering(((storage.foldername(name))[3])::uuid)
        else false end
);

create policy submission_snapshots_read_related on storage.objects
for select to authenticated
using (
    bucket_id = 'submission-snapshots'
    and private.is_active_user()
    and case
        when (storage.foldername(name))[1] = 'submission'
         and coalesce((storage.foldername(name))[2], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then private.can_read_submission(((storage.foldername(name))[2])::uuid)
        else false
    end
);

revoke all on function public.admin_revoke_user_sessions(uuid) from public, anon, authenticated;
revoke all on function public.admin_review_course(uuid, text, text) from public, anon, authenticated;
revoke all on function public.admin_set_course_status(uuid, public.course_status, text) from public, anon, authenticated;
revoke all on function public.admin_set_offering_status(uuid, public.offering_status, text) from public, anon, authenticated;
grant execute on function public.admin_revoke_user_sessions(uuid) to authenticated;
grant execute on function public.admin_review_course(uuid, text, text) to authenticated;
grant execute on function public.admin_set_course_status(uuid, public.course_status, text) to authenticated;
grant execute on function public.admin_set_offering_status(uuid, public.offering_status, text) to authenticated;

revoke all on function private.has_live_auth_session() from public, anon, authenticated;
grant execute on function private.has_live_auth_session() to authenticated;

-- Ensure new functions do not inherit Supabase's default PUBLIC execute grant.
alter default privileges in schema public revoke execute on functions from public;
alter default privileges in schema private revoke execute on functions from public;
