create function public.admin_create_profile(p_user_id uuid, p_username text, p_display_name text, p_role public.app_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_role not in ('student'::public.app_role, 'teacher'::public.app_role)
       or p_username !~ '^[a-z0-9._-]{3,40}$'
       or length(trim(p_display_name)) not between 1 and 80 then
        raise exception 'Invalid account information' using errcode = '22023';
    end if;
    if not exists (select 1 from auth.users u where u.id = p_user_id and u.email = p_username || '@app.zentrix') then
        raise exception 'Auth user does not match the internal username' using errcode = '22023';
    end if;
    insert into public.profiles (user_id, username, display_name, role, status, must_change_password)
    values (p_user_id, p_username, trim(p_display_name), p_role, 'active'::public.account_status, true);
    insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
    values ((select auth.uid()), 'account_created', 'profile', p_user_id::text, 'success', jsonb_build_object('username', p_username, 'role', p_role));
end;
$$;

create function public.admin_set_user_status(p_user_id uuid, p_status public.account_status, p_reason text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_affected integer;
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_user_id = (select auth.uid()) or length(trim(coalesce(p_reason, ''))) = 0 then
        raise exception 'A reason is required and the current administrator cannot disable itself' using errcode = '22023';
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

create function public.admin_mark_password_reset(p_user_id uuid, p_reason text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_affected integer;
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'A reason is required' using errcode = '22023'; end if;
    update public.profiles set must_change_password = true, updated_at = now()
    where user_id = p_user_id and status = 'active'::public.account_status;
    if not found then raise exception 'Active account not found' using errcode = 'P0002'; end if;
    delete from auth.sessions where user_id = p_user_id;
    get diagnostics v_affected = row_count;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values ((select auth.uid()), 'password_reset', 'profile', p_user_id::text, 'success', p_reason, jsonb_build_object('revoked_sessions', v_affected));
    return v_affected;
end;
$$;

create function public.admin_create_class(p_name text, p_timezone text)
returns uuid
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
    if length(trim(p_name)) not between 1 and 120 or not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p_timezone) then
        raise exception 'Invalid class name or time zone' using errcode = '22023';
    end if;
    insert into public.classes (name, timezone) values (trim(p_name), p_timezone) returning id into v_class_id;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
    values ((select auth.uid()), 'class_created', 'class', v_class_id::text, 'success', jsonb_build_object('timezone', p_timezone));
    return v_class_id;
end;
$$;

create function public.admin_set_class_teacher(p_class_id uuid, p_teacher_id uuid, p_assign boolean, p_reason text)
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
        if not exists (select 1 from public.profiles p where p.user_id = p_teacher_id and p.role = 'teacher'::public.app_role and p.status = 'active'::public.account_status) then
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

create function public.admin_set_class_member(p_class_id uuid, p_student_id uuid, p_assign boolean, p_reason text)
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
    if not exists (select 1 from public.profiles p where p.user_id = p_student_id and p.role = 'student'::public.app_role and p.status = 'active'::public.account_status) then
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

create function public.admin_upsert_environment(p_environment_key text, p_display_name text, p_category text, p_python_version text, p_image_digest text, p_dependency_lock text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_environment_key !~ '^[a-z0-9._-]{2,100}$' or length(trim(p_display_name)) not between 1 and 160
       or p_category not in ('python_basic','data_analysis') or p_python_version !~ '^[0-9]+\\.[0-9]+(\\.[0-9]+)?$'
       or p_image_digest !~ '^sha256:[0-9a-f]{64}$' or length(p_dependency_lock) > 500000 then
        raise exception 'Invalid managed environment configuration' using errcode = '22023';
    end if;
    insert into public.managed_environments (environment_key, display_name, category, python_version, image_digest, dependency_lock, status, created_by)
    values (p_environment_key, trim(p_display_name), p_category, p_python_version, p_image_digest, p_dependency_lock, 'unverified', (select auth.uid()))
    on conflict (environment_key) do update set display_name = excluded.display_name, category = excluded.category,
        python_version = excluded.python_version, image_digest = excluded.image_digest, dependency_lock = excluded.dependency_lock,
        status = 'unverified', retired_at = null;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
    values ((select auth.uid()), 'managed_environment_saved', 'managed_environment', p_environment_key, 'success', jsonb_build_object('category', p_category, 'image_digest', p_image_digest));
end;
$$;

create function public.admin_update_runtime_setting(p_setting_key text, p_setting_value jsonb, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_setting_key !~ '^[a-z0-9._-]{2,100}$'
       or p_setting_key ~* '(secret|token|password|credential|private[_-]?key|service[_-]?role|api[_-]?key)'
       or p_setting_value::text ~* '"[^"]*(secret|token|password|credential|private[_-]?key|service[_-]?role|api[_-]?key)[^"]*"[[:space:]]*:'
       or length(trim(coalesce(p_reason, ''))) = 0
       or octet_length(p_setting_value::text) > 32768 then
        raise exception 'Invalid runtime setting or audit reason' using errcode = '22023';
    end if;
    insert into public.runtime_settings (setting_key, setting_value, updated_by, updated_at)
    values (p_setting_key, p_setting_value, (select auth.uid()), now())
    on conflict (setting_key) do update set setting_value = excluded.setting_value, updated_by = excluded.updated_by, updated_at = now();
    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason)
    values ((select auth.uid()), 'runtime_setting_updated', 'runtime_setting', p_setting_key, 'success', p_reason);
end;
$$;

revoke all on function public.admin_create_profile(uuid, text, text, public.app_role) from public, anon, authenticated;
revoke all on function public.admin_set_user_status(uuid, public.account_status, text) from public, anon, authenticated;
revoke all on function public.admin_mark_password_reset(uuid, text) from public, anon, authenticated;
revoke all on function public.admin_create_class(text, text) from public, anon, authenticated;
revoke all on function public.admin_set_class_teacher(uuid, uuid, boolean, text) from public, anon, authenticated;
revoke all on function public.admin_set_class_member(uuid, uuid, boolean, text) from public, anon, authenticated;
revoke all on function public.admin_upsert_environment(text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.admin_update_runtime_setting(text, jsonb, text) from public, anon, authenticated;
grant execute on function public.admin_create_profile(uuid, text, text, public.app_role) to authenticated;
grant execute on function public.admin_set_user_status(uuid, public.account_status, text) to authenticated;
grant execute on function public.admin_mark_password_reset(uuid, text) to authenticated;
grant execute on function public.admin_create_class(text, text) to authenticated;
grant execute on function public.admin_set_class_teacher(uuid, uuid, boolean, text) to authenticated;
grant execute on function public.admin_set_class_member(uuid, uuid, boolean, text) to authenticated;
grant execute on function public.admin_upsert_environment(text, text, text, text, text, text) to authenticated;
grant execute on function public.admin_update_runtime_setting(text, jsonb, text) to authenticated;
