-- 运维端创建账号支持两种模式：
-- unified：Auth 使用 <username>@app.zentrix，profiles.email 为 null；
-- open：Auth 使用真实邮箱，profiles.email 保存该登录邮箱，contact_email 默认同邮箱。

drop function if exists public.admin_create_profile(uuid, text, text, public.app_role, uuid);

create function public.admin_create_profile(
    p_user_id uuid,
    p_username text,
    p_display_name text,
    p_role public.app_role,
    p_organization_id uuid default null,
    p_email text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_username text := lower(trim(coalesce(p_username, '')));
    v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_role not in ('student'::public.app_role, 'teacher'::public.app_role, 'admin'::public.app_role)
       or v_username !~ '^[a-z0-9._-]{3,40}$'
       or length(trim(coalesce(p_display_name, ''))) not between 1 and 80 then
        raise exception 'Invalid account information' using errcode = '22023';
    end if;
    if p_role = 'admin'::public.app_role and p_organization_id is null then
        raise exception 'Organization administrator requires an organization' using errcode = '22023';
    end if;
    if v_email is not null and (v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or v_email ~* '@app\.zentrix$') then
        raise exception 'Invalid email address' using errcode = '22023';
    end if;
    if exists (select 1 from public.profiles p where p.username = v_username) then
        raise exception 'Username is already taken' using errcode = '23505';
    end if;
    if v_email is not null and exists (select 1 from public.profiles p where lower(p.email) = v_email) then
        raise exception 'Email is already registered' using errcode = '23505';
    end if;

    if v_email is null then
        if not exists (
            select 1 from auth.users u
            where u.id = p_user_id and lower(u.email) = v_username || '@app.zentrix'
        ) then
            raise exception 'Auth user does not match the internal username' using errcode = '22023';
        end if;
    else
        if not exists (
            select 1 from auth.users u
            where u.id = p_user_id and lower(u.email) = v_email
        ) then
            raise exception 'Auth user does not match the email address' using errcode = '22023';
        end if;
    end if;

    insert into public.profiles (
        user_id, username, display_name, role, status, must_change_password, email, contact_email
    )
    values (
        p_user_id, v_username, trim(p_display_name), p_role, 'active'::public.account_status, true, v_email, v_email
    );

    if p_organization_id is not null then
        perform public.admin_set_organization_member(
            p_organization_id,
            p_user_id,
            true,
            'Account created with organization assignment'
        );
        if p_role = 'admin'::public.app_role then
            perform public.admin_set_organization_manager(
                p_organization_id,
                p_user_id,
                true,
                'Account created as organization administrator'
            );
        end if;
    end if;

    insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
    values (
        (select auth.uid()),
        'account_created',
        'profile',
        p_user_id::text,
        'success',
        jsonb_build_object(
            'username', v_username,
            'role', p_role,
            'organization_id', p_organization_id,
            'account_mode', case when v_email is null then 'unified' else 'open' end,
            'email', v_email
        )
    );
end;
$$;

revoke all on function public.admin_create_profile(uuid, text, text, public.app_role, uuid, text) from public, anon, authenticated;
grant execute on function public.admin_create_profile(uuid, text, text, public.app_role, uuid, text) to authenticated;
