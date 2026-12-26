-- 账号创建时可选加入组织；组织管理员（admin）必须有组织归属。
-- profile 与组织成员/管理员写入在同一事务内，任一步失败整体回滚。

drop function if exists public.admin_create_profile(uuid, text, text, public.app_role);

create function public.admin_create_profile(
    p_user_id uuid,
    p_username text,
    p_display_name text,
    p_role public.app_role,
    p_organization_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_role not in ('student'::public.app_role, 'teacher'::public.app_role, 'admin'::public.app_role)
       or p_username !~ '^[a-z0-9._-]{3,40}$'
       or length(trim(p_display_name)) not between 1 and 80 then
        raise exception 'Invalid account information' using errcode = '22023';
    end if;
    if p_role = 'admin'::public.app_role and p_organization_id is null then
        raise exception 'Organization administrator requires an organization' using errcode = '22023';
    end if;
    if not exists (select 1 from auth.users u where u.id = p_user_id and u.email = p_username || '@app.zentrix') then
        raise exception 'Auth user does not match the internal username' using errcode = '22023';
    end if;

    insert into public.profiles (user_id, username, display_name, role, status, must_change_password)
    values (p_user_id, p_username, trim(p_display_name), p_role, 'active'::public.account_status, true);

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
        jsonb_build_object('username', p_username, 'role', p_role, 'organization_id', p_organization_id)
    );
end;
$$;

revoke all on function public.admin_create_profile(uuid, text, text, public.app_role, uuid) from public, anon, authenticated;
grant execute on function public.admin_create_profile(uuid, text, text, public.app_role, uuid) to authenticated;
