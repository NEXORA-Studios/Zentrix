-- 分离两个管理角色：
--   admin   = 组织管理员（进入组织管理端，按 organization_members.is_manager 管理组织）
--   console = 平台运维（进入平台运维端，拥有平台级 RLS / RPC 权限）
-- 新枚举值需在独立迁移中提交，后续迁移才能引用。
alter type public.app_role add value if not exists 'console';
