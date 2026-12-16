-- 管理员账号的互相操作收紧为“只能重置密码”，并保留最后一名启用管理员的不变量。
-- 说明：当前策略下任何管理员都不能被停用，最后管理员保护作为防御性约束，防止后续放宽策略时出现无人可登录的情况。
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
    if v_target_role = 'admin'::public.app_role then
        raise exception 'Administrators can only reset each other''s passwords' using errcode = '42501';
    end if;

    if p_status = 'disabled'::public.account_status
       and not exists (
           select 1
           from public.profiles p
           where p.role = 'admin'::public.app_role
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
