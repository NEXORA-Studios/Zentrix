# 认证与会话

> 基线 HEAD `ff7bacf`（2026-12-30）。实现位置：`apps/api/src/handlers/auth.ts`、`roles.ts`、`registration.ts`、`src/auth.ts`、`packages/api_client/src/server.ts`，以及迁移 `20261221090000`、`20261226000000`、`20261226030000`、`20261226040000`、`20261228000000`、`20261228212511` 等。

## 账号模式

平台存在两种账号模式（`profiles.account_mode`）：

| 模式 | 登录标识 | 内部 Auth 邮箱 | 典型来源 |
| --- | --- | --- | --- |
| `unified`（统一账户） | 用户名（`^[a-z0-9._-]{3,40}$`，存库前转小写） | `<username>@app.zentrix` | 管理员/CSV 创建、Key 注册、Console 开户 |
| `open`（开放账户） | 真实邮箱 | 真实邮箱 | 主站公开注册（教师自助） |

登录接口 `/v1/auth/login` 根据 `mode` 或“标识中是否含 `@`”选择模式；`open` 模式禁止 `@app.zentrix` 保留域，`unified` 模式先格式校验用户名再用内部邮箱调用 Supabase Auth。若 `app` 传入（`student`/`teacher`/`admin`/`console`），还要求 `user_roles` 包含对应角色，否则 `wrong_role`。

## 会话与刷新

- Web 侧使用 `zentrix.session` httpOnly cookie，内容为 `{ accessToken, refreshToken, expiresAt }`，主站与四端共享（`ZENTRIX_COOKIE_DOMAIN`）。
- `createServerApi()`（`packages/api_client/src/server.ts`）在每次调用前检查 `expiresAt - 30s`，过期时调用 `/v1/auth/refresh` 并写回 cookie；并发刷新会复用一个 in-flight Promise；收到 401 时再用刷新后的 token 重试一次。RSC 渲染期间无法写 cookie，此时刷新后的 token 仅对当前请求有效。
- `/v1/auth/logout` 使用 service_role 调用 `auth.admin.signOut(token, "local")` 撤销会话，并清空 cookie。
- API 端鉴权：`authenticate()` 读取 `Authorization: Bearer <token>`，用用户客户端调用 `get_my_profile()` RPC 校验 token 与资料；`status != 'active'` 返回 `forbidden`；`must_change_password = true` 除 `allowPasswordChange` 路由外返回 `password_change_required`。

## 角色模型

- 角色枚举 `app_role`：`student`、`teacher`、`admin`、`console`。
- `profiles.role` 是主角色兼容字段；`user_roles` 是完整已授角色集合。`get_my_profile()` 返回合并后的 `roles` 数组。
- 登录后若账号没有任何可进入的子站，前端引导到主站 `/auth/roles`（`GET /v1/roles/me`）。
- 角色激活只能激活**已有待办**（`role_activations` 中 `activated_at is null`）；目前仅支持激活 `student` 与 `teacher`（`POST /v1/roles/activate`），不能自选其他角色。
- `profiles.role_activated` 与 `status` 区分“账号可登录”和“角色已激活”。`/v1/auth/register` 返回 `active` 只表示账号建立，不代表角色已激活。

## 注册

### 统一账户（Key 注册，学员）

1. `POST /v1/auth/register`，`mode: "unified"`，字段：`username`、`displayName`（1–80）、`password`（8–256）、`registrationKey`（转大写后匹配 `^[A-Z0-9]{6,16}$`）。
2. 服务端先按 IP 调用 `server_consume_registration_attempt(ip, 5, 3600)` 限制为每小时 5 次；再检查 `profiles` 与 `pending_registrations` 中用户名是否占用。
3. service_role 创建 Auth 用户（`email_confirm: true`，邮箱 `<username>@app.zentrix`），随后调用 `server_complete_registration(...)` 在数据库中校验 Key、容量并完成开户；失败则删除新建 Auth 用户后回滚。
4. 成功后 `role_activations` 留有 `student` 待激活记录；学员登录后在 `/auth/roles` 查看班级/组织信息预览并确认激活。

### 开放账户（邮箱注册，教师）

1. `POST /v1/auth/register`，`mode: "open"`，字段：`username`、`displayName`、`password`、`email`；不允许带 `registrationKey`，邮箱不能是 `@app.zentrix`。
2. 服务端用 anon 客户端 `auth.signUp()` 发起 Supabase 注册。若 Supabase 项目要求邮箱确认，则资料与 `role_activations(teacher)` 先写入 `pending_registrations`，返回 `status: "verification_sent"`；否则直接 `server_complete_registration` 并返回 `active`。
3. 邮箱验证：`POST /v1/auth/verify-email` 用 8 位数字验证码 `auth.verifyOtp({ type: "signup" })`，成功后调用 `server_complete_pending_registration(user_id)`（以 `DELETE ... RETURNING` 取走待注册记录再开户）。未落库的账号首次登录时也会触发该 RPC。
4. 重发：`POST /v1/auth/resend-confirmation` 按 `resend:<ip>` 计数（5 次/小时），调用 `auth.resend({ type: "signup", email })`；为避免枚举，总是返回成功提示。
5. 首次激活 `teacher` 可能发放 7 天标准试用（每邮箱仅一次，配额见 PRD）；激活失败返回 `conflict`。

### 注册侧错误

- 用户名/邮箱已占用、已有待确认注册、已用过试用：409 `conflict`。
- Key 不存在/撤销/过期/次数用完、字段非法：400 `invalid_request`（具体文案由 `registrationError` 映射）。
- 席位已满：409 `unavailable`。
- 频率超限：429 `rate_limited`。

## 激活学员角色时的入班预览与确认

`GET /v1/roles/me` 对 `student` 待办调用 `server_preview_student_activation(user_id)` 生成预览：目标班级；若班级归属组织，则包含组织名称、是否已是成员、是否将暂停个人授权。响应中的 `confirmation` 是绑定当前用户的 JSON 字符串。

`POST /v1/roles/activate`（`role: "student" | "teacher"`）可带该 `confirmation`；API 校验它与当前 `user_id` 匹配后转交 `server_activate_role`。数据库在准入锁下比对预览快照，信息变化会返回 `P0409`，API 映射为 409 `conflict`（需刷新后重新确认）。教师试用已领取时数据库返回 `55000`，API 也映射为 `conflict`。

## 资料、头像与改密

- `PATCH /v1/auth/profile`：更新 `displayName`、`email`（仅 `open` 账户可改，同步更新 Auth 邮箱）与头像（`multipart/form-data`，PNG/JPEG/WebP/GIF，≤2 MiB）。头像上传到 Vercel Blob `avatars/<userId>/<uuid>.<ext>`（公开 `access: "public"`），数据库只存 URL；凭据优先 `BLOB_STORE_ID` + `VERCEL_OIDC_TOKEN`，否则 `BLOB_READ_WRITE_TOKEN`。数据库更新走 `server_update_profile(p_user, p_name, p_email, p_avatar, p_fields)`；失败时回滚 Auth 邮箱并删除刚上传的 Blob。
- `POST /v1/auth/password`：校验当前密码（`updateUserPassword`）后调用 `server_record_password_change` 清除 `must_change_password` 并写审计。错误文案由 `PASSWORD_ERROR_COPY` 映射（当前密码错误、新密码相同、强度不足、改密过频、需重新登录等）。
- `GET /v1/auth/me`：返回当前 `Profile`（允许 `must_change_password` 账号访问）。

## service_role 使用边界

以下操作仅在 `apps/api` 内部以 service_role 执行，且都先完成 API 层身份/角色校验：

- 注册、Pending 开户、账号创建（Console/CSV）、改密记录、资料/角色/组织/订阅状态。
- `server_*` / `admin_*` RPC 与 `audit_events` 写入；`profiles.must_change_password`、`audit_events` 对 `authenticated` 无写授权。
- 队列入队（`server_request_notebook_run`、`server_request_lesson_check_run` 等）与执行闸读取节点状态。
- 登录/登出时调用 GoTrue Admin API（`signOut`、`createUser`、`deleteUser`、`updateUserById`）。

## 密码与账号状态

- `profiles.status`：`active` / `disabled`（enum `account_status`）。停用账号无法登录（GoTrue ban + API 校验）；重新启用不会自动重新加入外部班级或组织（见 `admin_set_user_status` 与 `20261228211543`）。
- `must_change_password`：管理员/CSV 建号或重置密码后为 true，除改密与查询自身资料外的接口都会被拒；改密成功后清除。
- 自助“忘记密码”流程：当前仓库未实现（见 PRD 待办）。
