-- 个人中心：区分登录邮箱与联系邮箱。
-- 开放账户：profiles.email 是经验证的登录邮箱；统一账户：profiles.email 为 null（Auth 用 username@app.zentrix 虚拟域）。
-- profile 编辑只修改 contact_email，不再触碰登录邮箱。

alter table public.profiles
    add column if not exists contact_email text;

alter table public.profiles
    drop constraint if exists profiles_contact_email_check;

alter table public.profiles
    add constraint profiles_contact_email_check
    check (contact_email is null or contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');

-- 清理历史数据：统一账户不应在 profiles.email 保存虚拟域地址。
update public.profiles
set email = null
where email ilike '%@app.zentrix';

-- 开放账户的联系邮箱默认与登录邮箱一致，之后可在个人中心单独修改。
update public.profiles
set contact_email = email
where email is not null
  and contact_email is null;

drop function if exists public.get_my_profile();

create or replace function public.get_my_profile()
returns table (
    user_id uuid,
    username text,
    display_name text,
    email text,
    contact_email text,
    avatar_url text,
    account_mode text,
    role public.app_role,
    roles public.app_role[],
    status public.account_status,
    must_change_password boolean,
    created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
    select p.user_id,
           p.username,
           p.display_name,
           p.email,
           p.contact_email,
           p.avatar_url,
           case when p.email is null then 'unified' else 'open' end as account_mode,
           p.role,
           coalesce(
               array_agg(r.role order by r.role) filter (where r.role is not null),
               case when p.role_activated then array[p.role] else array[]::public.app_role[] end
           ) as roles,
           p.status,
           p.must_change_password,
           p.created_at
    from public.profiles p
    left join public.user_roles r on r.user_id = p.user_id
    where p.user_id = (select auth.uid())
      and private.has_live_auth_session()
    group by p.user_id;
$$;

revoke all on function public.get_my_profile() from public, anon, authenticated;
grant execute on function public.get_my_profile() to authenticated;
