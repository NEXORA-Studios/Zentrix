-- 个人中心：头像地址与 profile 自助更新需要的字段。
-- email 已在 20261221090000 添加；这里补 avatar_url，并扩展 get_my_profile。

alter table public.profiles
    add column if not exists avatar_url text;

alter table public.profiles
    drop constraint if exists profiles_avatar_url_check;

alter table public.profiles
    add constraint profiles_avatar_url_check
    check (avatar_url is null or char_length(avatar_url) between 1 and 2048);

drop function if exists public.get_my_profile();

create or replace function public.get_my_profile()
returns table (
    user_id uuid,
    username text,
    display_name text,
    email text,
    avatar_url text,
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
           p.avatar_url,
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
