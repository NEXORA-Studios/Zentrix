# 认证与会话

ZENTRIX 用 Supabase Auth（GoTrue）做身份，但**所有账号由管理员创建**（`DISABLE_SIGNUP=true`）。会话以 cookie 形式在浏览器与 Next.js 之间流转；Server Action / RSC 在服务端用 `@supabase/ssr` 还原会话。

## 账号模型

- 用户名是 `^[a-z0-9._-]{3,40}$`，登录时前端拼成 `${username}@app.zentrix` 作为 email 传给 `signInWithPassword`。
- `profiles` 表（`user_id` 引用 `auth.users.id`）存 `role`（`student`/`teacher`/`admin`）、`status`（`active`/`disabled`）、`must_change_password`。
- 创建账号：管理员 CSV 导入 → `service.auth.admin.createUser`（随机 24 字节 base64url 临时密码）→ `admin_create_profile` RPC → 失败回滚删 auth 用户。`must_change_password` 默认 `true`。
- 重置密码：`admin_mark_password_reset` RPC（置 `must_change_password=true` + 审计）+ `admin.auth.admin.updateUserById`（设新临时密码）。

## 三类客户端

| 客户端 | 构造 | key | 持有者 | `auth.uid()` |
| --- | --- | --- | --- | --- |
| SSR 客户端 | `createClient()` in `apps/*/lib/supabase/server.ts` | publishable + cookie | Server Component / Server Action / `proxy.ts` | ✅ 可用 |
| Admin 客户端 | `createAdminClient()` in `apps/*/lib/supabase/admin.ts` | service_role | Server Action（仅 5 处） | ❌ `auth.uid()` 为 null |
| 浏览器客户端 | `createClient()` in `apps/student/lib/supabase/client.ts` | publishable | 当前未用于数据请求 | ✅（但少用） |

Admin 客户端 `persistSession:false` / `autoRefreshToken:false` / `detectSessionInUrl:false`——它是无状态的服务端特权客户端。

## 会话刷新（`proxy.ts`）

每个应用根目录 `proxy.ts`（Next.js 16 中间件，matcher 排除 `_next/static`、`_next/image`、`favicon.ico`、图片后缀）：

1. 用请求 cookie 建 `createServerClient`。
2. 调 `supabase.auth.getClaims()` —— 这会**自动刷新**过期 access token 并把新 cookie 写回 `response`。
3. 返回 `response`。

Server Component 中 `createClient()` 的 `setAll` 在 `try/catch` 里吞掉错误（RSC 不能写 cookie），依赖 `proxy.ts` 在下一请求刷新。

## 登录流（三端相同模式）

以 `apps/student/app/actions/auth.ts` 为例：

1. 校验用户名/密码格式 → `supabase.auth.signInWithPassword({ email: "${username}@app.zentrix", password })`。
2. 调 `supabase.rpc("get_my_profile")` 取 `role` / `status` / `must_change_password`。
3. 校验 `profile.user_id === data.user.id` 且 `status === "active"`；**角色必须匹配本端**（student 端要求 `role==="student"`，否则 `signOut` + `wrongRole`）。
4. `must_change_password` 为 true → `redirect("/change-password")`；否则 `redirect("/")`。

> `get_my_profile` 是 `security definer` + `private.has_live_auth_session()`，返回当前 `auth.uid()` 的 profile；它**不校验角色**，角色匹配由 Server Action 做。

## 会话校验助手

每个应用 `lib/*-session.ts` 提供 `require<Role>()` 与 `require<Role>PasswordChange()`：

```text
requireStudent()
  └─ getStudentSession()
       ├─ createClient()
       ├─ supabase.auth.getClaims() → userId   （无 → /login）
       ├─ supabase.rpc("get_my_profile")        （校验 user_id / status / role）
       └─ 若 must_change_password → 由调用方决定 redirect
```

- `requireStudent()` / `requireTeacher()` / `requireAdmin()`：must_change_password 为 true → redirect 到 `/change-password`。
- `requireStudentPasswordChange()` / `requireTeacherPasswordChange()` / `requireAdminPasswordChange()`：must_change_password 为 false → redirect 到 `/`。
- `requireAdmin()` 额外返回 `admin: createAdminClient()`。

**所有 RSC 页面与 Server Action 入口都先调 `require*()`**，未登录/角色不符直接 redirect。

## `must_change_password` 流

1. 管理员创建/重置账号 → `profiles.must_change_password = true`。
2. 用户登录后被 `require*()` 导到 `/change-password`。
3. 提交新密码（8–256 字符，两次一致）：
   - `supabase.auth.updateUser({ password })`（用 SSR 客户端，带用户身份）。
   - `createAdminClient().from("profiles").update({ must_change_password: false, updated_at: now() }).eq("user_id", userId).eq("status","active")`（service_role 直写，因为 `profiles` 对 `authenticated` 只授予有限列的 SELECT + display_name 的 UPDATE）。
   - `createAdminClient().from("audit_events").insert({ actor_id, action:"password_changed", object_type:"profile", object_id: userId, result:"success" })`。
4. `redirect("/")`。

> student / teacher / moderator 三端的 `changePasswordAction` 实现一致，差别只在角色校验。moderator 的 `changePasswordAction` 在 `auth.ts` 内，student/teacher 同。

## service_role 的使用边界

`createAdminClient()` 在三个应用中出现，**仅**用于以下 5 类操作：

| 操作 | 文件 | 原因 |
| --- | --- | --- |
| `server_request_notebook_run` | `apps/student/app/actions/run.ts:58` | RPC 要求 `auth.role()='service_role'`，且需用已校验的 `profile.user_id` 作参数 |
| `server_submit_notebook_snapshot` | `apps/student/app/actions/submission.ts:59` | 同上；学生无 `submission_snapshots` INSERT 权限 |
| `isExecutionAvailable` | `apps/student/lib/execution-gate.ts:12` | 读 `execution_nodes` / `managed_environments`（对 `authenticated` 无 grant）判断沙箱可用 |
| 清除 `must_change_password` + 写审计 | `apps/*/app/actions/auth.ts`（change-password）、`apps/moderator/app/actions/auth.ts`、`apps/teacher/app/actions/auth.ts` | `profiles` 列级 grant 不含 `must_change_password` UPDATE；`audit_events` 对 `authenticated` 无 INSERT |
| 账号 CRUD + 管理员页直查 | `apps/moderator/app/actions/administration.ts`、`apps/moderator/app/**` 各 page | `auth.admin.createUser/deleteUser/updateUserById`；`profiles`/`execution_nodes`/`managed_environments`/`runtime_settings` 对 `authenticated` 无 grant |

**核心约束**：service_role key 绝不出现在浏览器包（无 `NEXT_PUBLIC_` 前缀）；执行器与 `createAdminClient` 都在服务端。

## 登出

`signOutAction`（三端一致）：`supabase.auth.signOut({ scope: "local" })` → `redirect("/login")`。`scope:"local"` 只清当前会话 cookie，不撤销其他设备会话。批量撤销走 `admin_revoke_user_sessions` / `admin_set_user_status`（删 `auth.sessions`）。

## 会话"存活"判定

`private.has_live_auth_session()`（`security definer`）：

- `auth.uid()` 为 null → false。
- 取 JWT 的 `session_id`，查 `auth.sessions` 是否存在且未过期（`not_after`）。
- 若 JWT 无 `session_id`（某些服务端调用），退化为检查 `request.jwt.claim.sub` 是否存在。
- 捕获 `invalid_text_representation`（session_id 非 uuid）→ false。

`private.is_active_user/admin/teacher()` = `has_live_auth_session()` **且** `profiles` 中对应角色 + `status='active'` + `not must_change_password`。这是所有 RPC 与 RLS 的基石。
