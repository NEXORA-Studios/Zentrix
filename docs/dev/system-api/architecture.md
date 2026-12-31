# 架构总览

> 基线 HEAD `ff7bacf`（2026-12-30）。本文只描述仓库实现，不代表部署已验证。

## 拓扑

```text
site :3000 · student :8401 · teacher :8402 · admin :8403 · console :8404
                        │ Server Action / RSC（共享 httpOnly cookie: zentrix.session）
                        ▼
┌──────────────────────────────────────────────────────┐
│            apps/api  :8400  （统一 HTTP 入口）        │
│    anon key + 用户 JWT（RLS） / service_role（特权）  │
└───────────────────────┬──────────────────────────────┘
                        ▼
┌──────────────────────────────────────────────────────┐
│            自托管 Supabase（单一实例）                │
│  ┌────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │ GoTrue Auth│  │ Postgres 17  │  │ Storage      │  │
│  │            │  │ RPC + RLS +  │  │ 私有桶       │  │
│  │            │  │ 列级授权     │  │              │  │
│  └────────────┘  └──────┬───────┘  └──────────────┘  │
└─────────────────────────┼────────────────────────────┘
                          │ service_role（唯一外部消费者）
                          ▼
                 ┌────────────────┐
                 │ services/      │  rootless Docker + seccomp 沙箱
                 │   executor     │  轮询 executor_* RPC
                 └────────────────┘
```

另有 Vercel Blob 用于存储用户头像（只保存公开 URL 到 `profiles.avatar_url`，见 [`auth-and-session.md`](./auth-and-session.md)）。

## 应用一览

| 应用 | 包名 | 开发端口 | 角色要求 | 职责 |
| --- | --- | --- | --- | --- |
| `apps/site` | `@zentrix/app-site` | 3000 | 公开/已登录 | 官网、注册、邮箱验证、登录、改密、角色激活、个人中心（资料/头像/订阅/订单） |
| `apps/student` | `@zentrix/app-student` | 8401 | `student` | 班级课程、章节检测、Notebook 编辑/运行/提交、反馈查看 |
| `apps/teacher` | `@zentrix/app-teacher` | 8402 | `teacher` | 课程草稿/版本、班级安排、进度、批改与审核 |
| `apps/admin` | `@zentrix/app-admin` | 8403 | `admin`（提交申请需组织管理员 `is_manager`） | 组织工作台：席位、订阅到期、成员、席位增购/开票申请 |
| `apps/console` | `@zentrix/app-console` | 8404 | `console` | 全平台账号与班级、订阅与组织、课程审核/上下架、运行环境与执行节点、审计 |
| `apps/api` | `@zentrix/app-api` | 8400 | 见路由 | 唯一 HTTP 入口与 service_role 持有者 |

共享包：`@zentrix/package-api_client`（HTTP 客户端、Session 刷新、workspace 路径工具、DTO 类型）、`@zentrix/package-app_shell`、`@zentrix/package-common`，以及 `packages/framework/{shadcn-ui,nteract,react-bits}`。`packages/translation` 当前未接入任何应用，作为休眠包保留。

## 请求边界

### 浏览器 → Web 应用

- 浏览器不持有 Supabase 客户端或 token；会话保存在 httpOnly cookie `zentrix.session`（accessToken / refreshToken / expiresAt）。
- 表单提交使用 Server Action（`useActionState` 等），页面渲染使用 RSC。
- Web 应用在服务端通过各 app 的 `lib/api.ts` / `createServerApi()` 调 `apps/api`；过期前 30 秒自动刷新，RSC 渲染期间写 cookie 失败时刷新结果仅对当前请求有效（见 `packages/api_client/src/server.ts`）。
- 各 app 的 `proxy.ts` 只做 workspace 路径规范化/重定向与请求头注入，不承担鉴权；未登录跳转由页面/布局处理。

### Web → API → Supabase

| 组件 | 位置 | 凭据 | 用途 |
| --- | --- | --- | --- |
| Web 应用 | `apps/*/lib/api.ts`、`packages/api_client` | 无 Supabase 凭据 | 只持有 `ZENTRIX_API_URL` 与 cookie 会话 |
| API 用户客户端 | `apps/api/src/supabase.ts` `userClient(token)` | publishable key + 用户 JWT | 带 RLS 的查询与用户 RPC |
| API service 客户端 | `apps/api/src/supabase.ts` `serviceClient()` | `SUPABASE_SERVICE_ROLE_KEY` | 注册/激活、账号管理、消费订阅与席位、审计、队列入队、执行闸等 |

`apps/api` 环境变量解析见 `src/env.ts`：`SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_URL`、`SUPABASE_PUBLISHABLE_KEY` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`、`SUPABASE_SERVICE_ROLE_KEY`。

### API 入口

- `apps/api/app/route.ts`：健康/元信息（返回 `docs: docs/dev/system-api/api-surface.md`）。
- `apps/api/app/v1/[...path]/route.ts`：无 workspace 上下文的公开/平台路由（auth、subscriptions、roles、entitlements、payments、admin）。
- `apps/api/app/v1/workspace/[workspace]/[...path]/route.ts`：解析 `personal`、`<uuid>`（转为 `org:<uuid>`）或 `console`；允许 `teacher` / `student` / `organization` 区域，以及仅限 `console` 的 `admin` 区域；`organization` 不接受 `personal` 或 `?organizationId=`，任何 workspace 路由不接受 `?workspace=`。校验失败返回 400。
- 路由表在 `apps/api/src/routes.ts`，分发器在 `src/router.ts`：按 `Route` 声明在分发时执行 `authenticate` / `authenticateRole`，`must_change_password` 账号默认被拒绝（`password_change_required`），只有标记 `allowPasswordChange` 的路由放行。
- 完整接口见 [`api-surface.md`](./api-surface.md)。

## Workspace 路径

| 场景 | 页面路径（各 app） | API 前缀 |
| --- | --- | --- |
| 个人工作空间 | `/workspace/personal/...` | `/v1/workspace/personal/...` |
| 组织工作空间 | `/workspace/<org-uuid>/...` | `/v1/workspace/<org-uuid>/...` |
| 官网个人中心 | `/profile`（无 workspace 语义） | — |
| Console 平台端 | `/workspace/console/...` | `/v1/workspace/console/admin/...`（`/v1/admin/...` 仍保留兼容） |

- `apps/admin` 仅接受 `org:<uuid>`（组织 UUID 路径段），个人/console 路径 404。
- `apps/student`、`apps/teacher` 允许 `personal` 与组织 uuid，拒绝 `platform`/`console`。
- `apps/console` 仅接受 `console` 路径段，由 `app/workspace/[workspace]/layout.tsx` 校验；无旧 `/portal` 入口。
- 旧 `/portal` 与 `/workspace/:workspace/portal/*` 已删除并直接 404；旧 `?workspace=` / `?organizationId=` 工作台书签不再兼容（site 的旧 `/profile?workspace=` 仍由 `routeWorkspace` 处理）。
- 路径只表示“在哪个上下文里操作”，是否可读/可写仍由 API 与数据库按成员关系、角色与授权判定。

## 信任边界与权限模型

- 数据库是最终权限边界：表启用 RLS，敏感写入走 `security definer` 或仅授给 `service_role` 的 `server_*` / `admin_*` / `executor_*` RPC；`authenticated` 对 `public` 表的权限逐表、逐列显式授权（`auto_expose_new_tables = false`）。
- 无 Supabase 凭据的 Web 应用不能绕过 `apps/api`；API 内部对用户身份走 JWT + RLS，对管理操作再经 API 层角色校验后使用 service_role。
- 执行器是唯一的外部 service_role 消费者，只能通过 `executor_*` RPC 领取/回报任务与心跳，不能直接读写业务表（以迁移中的授权为准）。
- 用户角色为多角色模型：`profiles.role` 为主角色兼容字段，`user_roles` 记录全部已授角色；账号需 `status = 'active'`。角色激活见 [`auth-and-session.md`](./auth-and-session.md)。

## 轮询与实时性

没有 Realtime 订阅：

- Notebook 编辑：自动保存 800ms 防抖；提交后及运行期间页面每 3 秒 `router.refresh()`。
- 一次性运行/章节检测运行状态：客户端以 1.4 秒间隔轮询 API 的 run 状态端点。
- 其余页面靠 Server Action 后的 `revalidatePath` / `router.refresh()` 刷新。

## 部署形态（仓库侧配置）

- 六个应用各有 `vercel.json`，是独立 Vercel 项目；`apps/api` 用 `@zentrix/app-api#dev/start`（见根 `turbo.json`），API 路由通过 `BLOB_STORE_ID` / `VERCEL_OIDC_TOKEN` / `BLOB_READ_WRITE_TOKEN` 访问 Vercel Blob。
- 根 `turbo.json` 的 `globalEnv` 列出共享环境：`NEXT_PUBLIC_SUPABASE_URL`、`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`、`SUPABASE_SERVICE_ROLE_KEY`、`NODE_ENV`、`ZENTRIX_API_URL`、`ZENTRIX_SITE_URL`、`ZENTRIX_COOKIE_DOMAIN`、`ZENTRIX_PAYMENT_PROVIDER`、`ZENTRIX_AUTH_REDIRECT_URL`、`NEXT_PUBLIC_*_URL`。
- 执行器是独立 Node.js 服务（`services/executor`），运行在带 rootless Docker 的专用执行节点；队列与节点状态都在同一个 Postgres 中。详见 [`executor-service.md`](./executor-service.md)。
