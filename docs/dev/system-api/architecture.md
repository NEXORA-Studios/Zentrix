# 架构总览

## 拓扑

```text
┌─────────────┐   ┌─────────────┐   ┌─────────────┐
│  student    │   │  teacher    │   │  moderator  │   三个 Next.js 16 Web 应用
│  :8401      │   │  :8402      │   │  :8403      │   （生产各自独立 Vercel 项目）
└──────┬──────┘   └──────┬──────┘   └──────┬──────┘
       │ Server Action / RSC （httpOnly cookie 会话 + JWT）  │
       ▼                 ▼                      ▼
┌──────────────────────────────────────────────────────┐
│            apps/api  :8400  （统一 HTTP 入口）        │
│    anon key + 用户 JWT(RLS) / service_role(特权)      │
└───────────────────────┬──────────────────────────────┘
                        ▼
┌──────────────────────────────────────────────────────┐
│           自托管 Supabase（单一实例）                 │
│  ┌────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │ GoTrue Auth│  │ Postgres 17  │  │ Storage      │  │
│  │（cookie    │  │ RPC + RLS +  │  │ 3 private    │  │
│  │  SSR）     │  │ column grants│  │ buckets      │  │
│  └────────────┘  └──────┬───────┘  └──────────────┘  │
└─────────────────────────┼────────────────────────────┘
                          │ service_role key（唯一外部消费者）
                          ▼
                 ┌────────────────┐
                 │ services/      │   rootless Docker + seccomp 沙箱
                 │   executor     │   轮询 executor_* RPC
                 │ (Node.js)      │
                 └────────────────┘
```

## 三个应用

| 应用           | 包名                   | 端口（开发） | 角色                                        | 职责                                                                     |
| -------------- | ---------------------- | ------------ | ------------------------------------------- | ------------------------------------------------------------------------ |
| `apps/student` | `@zentrix/app-student` | 8401         | `student`                                   | 班级课程、章节检测、Notebook 编辑/运行/提交、反馈查看                    |
| `apps/teacher` | `@zentrix/app-teacher` | 8402         | `teacher`                                   | 课程草稿/版本、班级安排、进度、批改与审核提交                            |
| `apps/admin`   | `@zentrix/app-admin`   | 8403         | `admin` + `organization_members.is_manager` | 组织工作台：席位、订阅到期日、成员、席位增购/开票申请                    |
| `apps/console` | `@zentrix/app-console` | 8404         | `admin`                                     | 全平台账号与班级、订阅与组织、课程审核与上下架、运行环境与执行节点、审计 |

三者共享 `packages/framework/shadcn-ui`（shadcn 组件）。原 `packages/app_shell`（`WorkspaceShell` 布局、`theme-provider`）已随各端 UI 一起移除，界面规格记录在 `apps/*/UI_SPEC.md`。其余代码相互独立。`packages/*` 不依赖任何 `next/*`，可被桌面端复用（见历史讨论）。

## 请求边界

### 1. 浏览器 → Web 应用（Server Action / RSC）

- 浏览器**不持有**任何 Supabase 客户端，也不持有 token：会话在 httpOnly cookie（`zentrix.session`）里。
- 表单提交用 `useActionState` + Server Action（见 [`server-actions.md`](./server-actions.md)）。
- 页面渲染用 React Server Component，在服务端用 `createServerApi()`（`packages/api_client/src/server.ts`）调 `apps/api` 查询。

### 2. Web → API → Supabase（key 只留在 API）

| 组件                         | 文件                                 | key                         | 用途                                                         |
| ---------------------------- | ------------------------------------ | --------------------------- | ------------------------------------------------------------ |
| `apps/*`（Web）              | `lib/api.ts`（httpOnly cookie 会话） | 无                          | 只持有 `ZENTRIX_API_URL` 与会话 cookie，不接触 Supabase      |
| `apps/api`（anon 客户端）    | `src/supabase.ts` `userClient()`     | publishable key + JWT       | 登录/刷新；带用户 token 的 RLS 查询与 RPC                    |
| `apps/api`（service 客户端） | `src/supabase.ts` `serviceClient()`  | `SUPABASE_SERVICE_ROLE_KEY` | 账号管理（CSV/重置/改密审计）、`server_*` 入队、执行闸读节点 |

会话：Web 把 access/refresh token 放 httpOnly cookie（`zentrix.session`）；`packages/api_client/src/server.ts` 过期自动
经 `/v1/auth/refresh` 换新。原 `proxy.ts` 中间件已移除。

### 3. Next.js → Postgres（三种路径）

```text
Server Action
   ├── supabase.rpc("xxx", {...})          ← 公共路径：走 SECURITY DEFINER 函数 + RLS
   ├── supabase.from("t").select(...)      ← 直查：仅选 RLS + 列级 grant 允许的列
   └── admin.from("t").insert/update(...)  ← 服务端直写：仅 admin 端的审计/profiles 等
```

- **RPC 优先**：所有带校验、副作用、跨表逻辑的写入都封装在 `public.*` 函数里（`security definer`，体内做 `auth.uid()` + `private.is_active_*()` 二次校验）。
- **直查**：只读页面用 `.from().select()` 读**已授予列**（见 [`database.md` 列级授权矩阵](./database.md#列级授权矩阵)）。`content_markdown`、`correct_answer`、`test_config` 等敏感列**不在** grant 中，只能经 RPC 读。
- **服务端直写**：仅 `moderator` 的审计日志插入、`profiles.must_change_password` 清除、`execution-gate.ts` 读取节点状态；这些表/列对 `authenticated` 无 grant，靠 service_role 绕过 RLS。

### 4. 执行器 → Postgres

执行器是唯一持有 service_role key 的外部进程（`services/executor/src/test-worker.mjs`）。它**只调用** `executor_*` RPC，不写表、不读业务表：

- `executor_heartbeat_node` 每 ~30s 上报容量与安全状态。
- `executor_claim_next_test` / `executor_claim_next_run` 抢占作业（`pg_advisory_xact_lock` 串行化）。
- `executor_finish_test` / `executor_finish_run` 回写结果（校验 `public_result` schema）。
- `executor_test_lease_active` / `executor_run_lease_active` 轮询租约（管理员紧急停用 offering 时撤销）。

前端从不直接调用 `executor_*`；学生通过 `server_request_notebook_run`（service_role，由 Server Action 代调）入队，执行器侧消费。

## 信任边界

| 边界              | 信任依据                                                                      |
| ----------------- | ----------------------------------------------------------------------------- |
| 浏览器 ↔ Web 应用 | httpOnly cookie `zentrix.session`（access/refresh token），过期自动刷新       |
| Web ↔ API         | `ZENTRIX_API_URL` + 会话 cookie 透传的 Bearer JWT                             |
| API ↔ Postgres    | anon key + 用户 JWT（`auth.uid()` 可用）**或** service_role key（仅特权端点） |
| 执行器 ↔ Postgres | service_role key + `ZENTRIX_EXECUTION_NODE_KEY`（节点身份）                   |
| Postgres 内部     | `SECURITY DEFINER` 函数 + `private.is_active_*()` + RLS + 列级 grant 四层叠加 |

**关键不变量**：

1. `service_role` key **绝不**进浏览器包（不放在 `NEXT_PUBLIC_*`），也**不在任何 Web 应用里**；仅 `apps/api` 服务端与 `services/executor` 持有。
2. 所有 `public.*` 函数体内**重复校验** `auth.uid()` 与角色，授予角色只是第一道门。
3. `assessment_questions.correct_answer` / `test_config`、`lessons.content_markdown`、`tasks.notebook_template` / `test_config` 等"答案/内容"列对 `authenticated` **无 SELECT grant**，只能经 `get_*` / `teacher_get_*` RPC 读（RPC 对学生剥离答案/测试源）。
4. 执行器沙箱是 fail-closed：节点未通过安全认证（`security_attested`、seccomp 摘要、rootless 等）则 `isExecutionAvailable` 返回 false，提交/运行被拒。

## 部署形态

- **四个 Next.js 应用** → Vercel，各自独立项目，Root Directory 选 `apps/<name>`，打开 "Include files outside the root directory"（依赖 `packages/*`）。`apps/api` 的 service-role key 仅在服务端注入；Web 端只配 `ZENTRIX_API_URL`。
- **Supabase** → 自托管（`/opt/zentrix/supabase/.env`），`DISABLE_SIGNUP=true`、`ENABLE_EMAIL_AUTOCONFIRM=true`，账号只由管理员经 `importAccountCsvAction` 创建。
- **执行器** → 独立节点（rootless Docker + seccomp），`SUPABASE_URL`（HTTPS）、`SUPABASE_SERVICE_ROLE_KEY`、`ZENTRIX_EXECUTION_NODE_KEY`。

详见 [`docs/dev/deployment-env.md`](../deployment-env.md)。

## 不存在的接口面

为避免误解，以下是**当前未实现**的接口：

- **对外公开 API / Webhook**：`apps/api` 仅供内部三个 Web 应用调用，不面向第三方，无 OAuth、无签名、无配额计费。
- **Realtime**：`config.toml` 开启但代码未使用；前端用轮询。
- **课程包导入/导出**：无 RPC、无 schema、无 UI、无 CLI。
- **外部 API / Webhook**：无对外 HTTP 接口。
- **GraphQL**：`config.toml` 暴露 `graphql_public` schema，但应用未使用。
