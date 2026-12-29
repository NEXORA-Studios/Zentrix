# 认证与会话

主站 `apps/site` 统一处理登录、注册、邮箱验证、角色激活与改密。主站和四个子站共享 httpOnly cookie `zentrix.session`，Web 应用不持有 Supabase key。配置见[部署环境](../deployment-env.md)，请求字段见 [HTTP API](./api-surface.md)。

## 自助开户与激活

`apps/site/app/actions/auth.ts` 调用 `apps/api/src/handlers/auth.ts`。用户名规范化为 `^[a-z0-9._-]{3,40}$`，登录时传入 `username` 字段的值按模式区分。

| 模式 | `/auth/register` | 登录凭据 | `/auth/roles` 激活结果 |
| --- | --- | --- | --- |
| 开放 `open` | 真实邮箱，禁止 `@app.zentrix`，不填 Key | 邮箱和密码 | 教师：按邮箱及账号校验唯一，发放 7 天标准试用并占本人席位 |
| 统一 `unified` | 班级 Key，不填邮箱；API 用已确认的 `username@app.zentrix` 创建 Auth 用户 | 用户名和密码 | 学员：复核 Key 和可定位的个人订阅席位，入班、计次并记录相应席位 |

1. `POST /v1/auth/register` 与 `POST /v1/auth/resend-confirmation` 分桶限流，各 5 次/小时/IP。开放账户通常返回 `verification_sent`，资料暂存在 `pending_registrations`，用户名已占用。主站 `/auth/resend-confirmation` 可请求重发；成功响应不证明投递成功。
2. `/auth/verify-email` → `POST /v1/auth/verify-email` → `verifyOtp(type=signup)` 校验 8 位数字 → `server_complete_pending_registration` 在同一数据库事务内开户并删除待注册记录，回主站邮箱登录。已确认但无 profile 时登录补办。若 Auth 注册即确认，API 可直接开户；这不是推荐部署配置。
3. 统一账户直接调用 `server_complete_registration`，校验 Key 与容量，失败尝试删除新建 Auth 用户。开户成功返回 `active`，主站可自动登录。两种自助模式均先建 `profiles(role_activated=false)` 和待办 `role_activations`，不发放角色、不占位、不消耗 Key。
4. `GET /v1/roles/me` 返回已授和待激活角色；`POST /v1/roles/activate` 仅接受 `student` 或 `teacher`，`server_activate_role` 锁定本人待办。若 Key 在开户后失效，激活可能失败，不表示账号未创建。

## 平台运维开户与角色

- Console 可通过 `POST /v1/admin/users` 或 `POST /v1/admin/accounts/csv/import` 批量流程创建学员、教师或组织管理员。统一账户使用合成邮箱，开放账户使用真实邮箱，Auth 管理接口直接确认；`admin_create_profile` 写档案和可选组织关系，`admin` 必须指定组织。失败时 API 尝试删除 Auth 用户。
- `profiles.role` 是兼容主角色；`get_my_profile().roles` 来自 `user_roles`，未激活时可为空。`admin` 是组织管理员，工作台提交申请还须目标组织 `is_manager`；`console` 才能访问 `/v1/admin/*`，不是购买专业套餐自动授予的角色。
- Console 重置密码走 `admin_mark_password_reset` 和 Auth 管理接口设置临时密码。此流程不是忘记密码自助重置。

## 登录与会话刷新

1. 主站 `loginAction` → `POST /v1/auth/login`。API 用 `signInWithPassword`、`get_my_profile` 校验用户 ID 和 `status=active`。如显式传 `app`，角色集合必须包含相应角色，否则撤销会话并返回 `wrong_role`。主站可省略 `app`，登录后按可用入口分流。
2. `packages/api_client/src/server.ts` 的 `createServerApi()` 使用 cookie 存 `{accessToken, refreshToken, expiresAt}`。强制改密优先去 `/auth/change-password`；无可用入口去 `/auth/roles`；有权限时按 `portal` 或可用入口进入子站。
3. 子站通过 `GET /v1/auth/me` 与会话助手校验角色集合。会话临近过期（30 秒）用 `POST /v1/auth/refresh` 换新；RSC 无法写 cookie 时新 token 仅本次请求有效。
4. 登出通过 `POST /v1/auth/logout` 撤销会话，Web 清 cookie，返回主站 `/auth/login`。`admin_revoke_user_sessions` / `admin_set_user_status` 可删除 `auth.sessions`。

## `must_change_password` 流

Console 开户或重置后需要改密。主站核对当前密码、新密码（8–256 字符）和确认值，经 `POST /v1/auth/password` 调 Auth REST `PUT /auth/v1/user`，随后 `server_record_password_change` 清标记并写审计。带 `portal` 时复核权限后跳子站，否则回主站选择入口。Auth 请求和 SQL 不是一个事务。

## 客户端与信任边界

- Web 通过 `packages/api_client` 传 Bearer token；API 在 `apps/api/src/supabase.ts` 创建匿名客户端或带用户 JWT 的 `userClient()`，后者供 RLS 和用户 RPC 使用。
- `serviceClient()` 在 API 处理注册、激活、Auth 管理、资料和审计、授权与组织、订单、执行闸和入队等特权操作。服务专用 RPC 不能依赖用户 JWT，调用者 ID 须由 API 确定。服务密钥不得放入 `NEXT_PUBLIC_*` 或 Web 应用；执行器独立配置。
- `private.has_live_auth_session()` 检查 `auth.uid()`、JWT `session_id` 对应的 `auth.sessions` 与 `not_after`；无 session_id 时检查 sub，非法 UUID 返回 false。`private.is_active_user()` 另要求账号启用且无需改密。`is_active_teacher()`、历史命名 `is_active_admin()` 分别检查教师、平台运维角色。
