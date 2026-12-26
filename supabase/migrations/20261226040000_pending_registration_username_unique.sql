-- 待确认注册也应占用用户名，避免开放账户确认后才暴露用户名冲突。
create unique index if not exists pending_registrations_username_unique_idx
    on public.pending_registrations (username);
