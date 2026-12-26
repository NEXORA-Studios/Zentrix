# 认证与会话

ZENTRIX 用 Supabase Auth（GoTrue）做身份，但**所有账号由管理员创建**（`DISABLE_SIGNUP=true`）。会话以 httpOnly cookie（`zentrix.session`）形式在浏览器与 Web 应用之间流转；Web 应用把访问/刷新 token 经 `apps/api` 的 `/v1/auth/*` 换取与校验，不再直接持有任何 Supabase key。

## 账号模型

- 用户名是 `^[a-z0-9._-]{3,40}$`，登录时前端拼成 `${username}@app.zentrix` 作为 email 传给 `signInWithPassword`。
- `profiles` 表（`user_id` 引用 `auth.users.id`）存 `role`（`student`/`teacher`/`admin`）、`status`（`active`/`disabled`）、`must_change_password`。
- 创建账号：管理员在控制台「账号 → 添加新用户」表格逐行填写或导入 CSV，再点击「创建用户」生成 CSV 走 `POST /v1/admin/accounts/csv/import`（也提供单个创建 API `POST /v1/admin/users`）→ `service.auth.admin.createUser`（随机 24 字节 base64url 临时密码；统一账户用 `username@app.zentrix`，开放账户用真实邮箱 `email_confirm: true`）→ `admin_create_profile` RPC（`p_email` 可为空；开放账户写入 `profiles.email`/`contact_email`，统一账户为 null；可带可选 `organization_id`，组织管理员必须带组织）→ 失败回滚删 auth 用户。`must_change_password` 默认 `true`。
- 重置密码：`admin_mark_password_reset` RPC（置 `must_change_password=true` + 审计）+ `admin.auth.admin.updateUserById`（设新临时密码）。

## 三类客户端

| 客户端         | 构造                                                       | key                            | 持有者                               | `auth.uid()`            |
| -------------- | ---------------------------------------------------------- | ------------------------------ | ------------------------------------ | ----------------------- |
| Web 会话客户端 | `createServerApi()` in `packages/api_client/src/server.ts` | 无（httpOnly cookie + Bearer） | Web Server Component / Server Action | 在 API 内               |
| API 用户客户端 | `userClient()` in `apps/api/src/supabase.ts`               | publishable + 用户 JWT         | apps/api                             | ✅ 可用                 |
| API 特权客户端 | `serviceClient()` in `apps/api/src/supabase.ts`            | service_role                   | apps/api（仅特权端点）               | ❌ `auth.uid()` 为 null |

`apps/*` 里的 `lib/api.ts` 包装 `createServerApi`：cookie 存 `{accessToken, refreshToken, expiresAt}`，过期自动经 `/v1/auth/refresh` 换新；换新写入 cookie，写失败（RSC 渲染期间）时仅本请求生效。Web 端不接触 Supabase。

## 会话刷新（`packages/api_client/src/server.ts`）

- Web 端没有中间件。`createServerApi().session()/profile()` 在每次调用前检查 `expiresAt - 30s`，过期则用 refresh token 调 `POST /v1/auth/refresh`，成功后把新会话写回 httpOnly cookie。
- RSC 渲染期间 `store.write` 失败会被忽略（Next 不让 RSC 写 cookie），刷新后的 token 仅本次请求有效；下一个请求会再刷新一次。

## 登录流（三端相同模式）

以 `apps/student/app/actions/auth.ts` 为例：

1. Web 校验用户名/密码格式 → `POST /v1/auth/login {username, password, app}`。
2. `apps/api` 用 anon key `signInWithPassword`（email=`${username}@app.zentrix`）→ 调 `get_my_profile` 取 `role/status/must_change_password` → 校验 `profile.user_id === data.user.id` 且 `status==="active"`；**角色必须匹配 `app` 参数**（student 端要求 `role==="student"`，否则撤销 token 并返回 403 `wrong_role`）。
3. Web 把 `{session, profile}` 写入 httpOnly cookie，`must_change_password` 为 true → `redirect("/change-password")`；否则 `redirect("/")`。

> `get_my_profile` 是 `security definer` + `private.has_live_auth_session()`，返回当前 `auth.uid()` 的 profile；它**不校验角色**，角色匹配由 API 按 `app` 参数做。

## 会话校验助手

每个应用 `lib/*-session.ts` 提供 `require<Role>()` 与 `require<Role>PasswordChange()`：

```text
requireStudent()
  └─ getStudentSession()
       ├─ createServerApi()（读 httpOnly cookie）
       ├─ GET /v1/auth/me → profile（无 → /login；API 不可达 → /login?status=unavailable）
       ├─ 校验 profile.role === "student"
       └─ 若 must_change_password → 由调用方决定 redirect
```

- `requireStudent()` / `requireTeacher()` / `requireAdmin()`：must_change_password 为 true → redirect 到 `/change-password`。
- `requireStudentPasswordChange()` / `requireTeacherPasswordChange()` / `requireAdminPasswordChange()`：must_change_password 为 false → redirect 到 `/`。

**所有 RSC 页面与 Server Action 入口都先调 `require*()`**，未登录/角色不符直接 redirect。

## `must_change_password` 流

1. 管理员创建/重置账号 → `profiles.must_change_password = true`。
2. 用户登录后被 `require*()` 导到 `/change-password`。
3. 提交当前密码与新密码（新密码 8–256 字符，两次一致）→ `POST /v1/auth/password`（`allowPasswordChange` 端点）：
    - 由于 `userClient(token)` 只有 Authorization 头、没有 Supabase Auth 本地 session，改密改用 Auth REST `PUT /auth/v1/user`（apikey + Bearer token）；当前密码与密码策略由 Supabase 校验，错误消息原样透传。
    - `serviceClient().from("profiles").update({ must_change_password: false, ... }).eq("user_id", userId)`（service_role 直写，因为 `profiles` 对 `authenticated` 只授予有限列的 SELECT + display_name 的 UPDATE）。
    - `serviceClient().from("audit_events").insert({ actor_id, action:"password_changed", ... })`。
4. Web 改密成功后：带 `portal` 参数时重新读取 profile 校验权限并直接 redirect 到对应子站；没有 `portal` 参数时回到主站中转页选择入口。

> 主站页面提供当前密码、新密码、确认新密码三个字段；子站的 `/change-password` 统一 redirect 到主站处理。

## service_role 的使用边界

`serviceClient()` 只在 `apps/api` 出现，**仅**用于以下 5 类操作：

| 操作                                                              | apps/api 位置                                                          | 原因                                                                                                                                       |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `server_request_notebook_run` / `server_submit_notebook_snapshot` | `handlers/student.ts`（run/submit）                                    | RPC 要求 `auth.role()='service_role'`；`student_id` 取自已校验的 JWT profile，不再由调用方声明                                             |
| `isExecutionAvailable`                                            | `execution-gate.ts`                                                    | 读 `execution_nodes` / `managed_environments`（对 `authenticated` 无 grant）判断沙箱可用                                                   |
| 清除 `must_change_password` + 写审计                              | `handlers/auth.ts`（/v1/auth/password）                                | `profiles` 列级 grant 不含 `must_change_password` UPDATE；`audit_events` 对 `authenticated` 无 INSERT                                      |
| 账号 CRUD                                                         | `handlers/admin.ts`（CSV / 重置密码 / 禁用）                           | `auth.admin.createUser/updateUserById`；`profiles`/`execution_nodes`/`managed_environments`/`runtime_settings` 对 `authenticated` 无 grant |
| 管理员页特权读                                                    | `handlers/admin.ts`（overview/users/classes/courses/runtime/settings） | review 队列、审计、运行节点等表/列对 `authenticated` 无 grant，且**必须是 admin** 才能命中这些端点                                         |

**核心约束**：service_role key 绝不出现在浏览器包（无 `NEXT_PUBLIC_` 前缀），也不存在于任何 Web 应用；只有 `apps/api` 服务端与 `services/executor` 持有。

## 登出

`signOutAction`（三端一致）：先 `POST /v1/auth/logout`（API 用 service_role 撤销当前 token），再清掉 httpOnly cookie → `redirect("/login")`。批量撤销走 `admin_revoke_user_sessions` / `admin_set_user_status`（删 `auth.sessions`）。

## 会话"存活"判定

`private.has_live_auth_session()`（`security definer`）：

- `auth.uid()` 为 null → false。
- 取 JWT 的 `session_id`，查 `auth.sessions` 是否存在且未过期（`not_after`）。
- 若 JWT 无 `session_id`（某些服务端调用），退化为检查 `request.jwt.claim.sub` 是否存在。
- 捕获 `invalid_text_representation`（session_id 非 uuid）→ false。

`private.is_active_user/admin/teacher()` = `has_live_auth_session()` **且** `profiles` 中对应角色 + `status='active'` + `not must_change_password`。这是所有 RPC 与 RLS 的基石。
