-- 将历史上拥有 admin 角色的平台管理员迁移为 console；组织管理员改由 admin 角色进入组织管理端。

insert into public.user_roles (user_id, role)
select distinct ur.user_id, 'console'::public.app_role
from public.user_roles ur
where ur.role = 'admin'::public.app_role
on conflict (user_id, role) do nothing;

delete from public.user_roles
where role = 'admin'::public.app_role;

update public.profiles
set role = 'console'::public.app_role, updated_at = now()
where role = 'admin'::public.app_role;

-- 现有组织管理员补发 admin 角色，保证迁移后可直接进入组织管理端。
insert into public.user_roles (user_id, role)
select distinct m.user_id, 'admin'::public.app_role
from public.organization_members m
where m.removed_at is null
  and m.is_manager
on conflict (user_id, role) do nothing;

-- ------------------------------------------------------------------ 平台运维权限判定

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
          and private.has_role(p.user_id, 'console'::public.app_role)
          and p.status = 'active'::public.account_status
          and not p.must_change_password
    );
$$;

-- ------------------------------------------------------------------ 账号状态：最后一名平台运维保护

create or replace function public.admin_set_user_status(p_user_id uuid, p_status public.account_status, p_reason text)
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

    if not exists (select 1 from public.profiles p where p.user_id = p_user_id) then
        raise exception 'Account not found' using errcode = 'P0002';
    end if;
    if private.has_role(p_user_id, 'console'::public.app_role) then
        raise exception 'Platform operators can only reset each other''s passwords' using errcode = '42501';
    end if;

    if p_status = 'disabled'::public.account_status
       and not exists (
           select 1
           from public.profiles p
           where private.has_role(p.user_id, 'console'::public.app_role)
             and p.status = 'active'::public.account_status
             and p.user_id <> p_user_id
       ) then
        raise exception 'Cannot disable the last active platform operator' using errcode = '22023';
    end if;

    update public.profiles set status = p_status, updated_at = now() where user_id = p_user_id;
    if not found then raise exception 'Account not found' using errcode = 'P0002'; end if;
    delete from auth.sessions where user_id = p_user_id;
    if p_status = 'disabled'::public.account_status then
        perform private.release_user_seats(p_user_id);
    end if;
    get diagnostics v_affected = row_count;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values ((select auth.uid()), case when p_status = 'disabled'::public.account_status then 'account_disabled' else 'account_enabled' end,
        'profile', p_user_id::text, 'success', p_reason, jsonb_build_object('revoked_sessions', v_affected));
    return v_affected;
end;
$$;

-- ------------------------------------------------------------------ 组织管理员设置时同步 admin 角色

create or replace function public.admin_set_organization_manager(
    p_org_id uuid,
    p_user_id uuid,
    p_is_manager boolean,
    p_reason text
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
    if length(trim(coalesce(p_reason, ''))) = 0 then
        raise exception 'A reason is required' using errcode = '22023';
    end if;
    update public.organization_members m
    set is_manager = coalesce(p_is_manager, false)
    where m.organization_id = p_org_id and m.user_id = p_user_id and m.removed_at is null;
    if not found then
        raise exception 'Organization membership not found' using errcode = 'P0002';
    end if;
    if coalesce(p_is_manager, false) then
        insert into public.user_roles (user_id, role, granted_by)
        values (p_user_id, 'admin'::public.app_role, (select auth.uid()))
        on conflict (user_id, role) do nothing;
    end if;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values ((select auth.uid()), 'organization_manager_updated', 'organization', p_org_id::text, 'success', p_reason,
        jsonb_build_object('organization_id', p_org_id, 'user_id', p_user_id, 'is_manager', coalesce(p_is_manager, false)));
end;
$$;

revoke all on function public.admin_set_organization_manager(uuid, uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.admin_set_organization_manager(uuid, uuid, boolean, text) to authenticated;
