# 架构总览

## 拓扑

```text
site :3000 · student :8401 · teacher :8402 · admin :8403 · console :8404
                        │ Server Action / RSC（共享 httpOnly cookie）
                        ▼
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

## 主站与四个子站

| 应用           | 包名                   | 端口（开发） | 角色                                        | 职责                                                                     |
| -------------- | ---------------------- | ------------ | ------------------------------------------- | ------------------------------------------------------------------------ |
| `apps/site` | `@zentrix/app-site` | 3000 | 访客或已登录用户 | 官网、注册、验证码、登录、改密、角色激活、个人中心 |
| `apps/student` | `@zentrix/app-student` | 8401         | `student`                                   | 班级课程、章节检测、Notebook 编辑/运行/提交、反馈查看                    |
| `apps/teacher` | `@zentrix/app-teacher` | 8402         | `teacher`                                   | 课程草稿/版本、班级安排、进度、批改与审核提交                            |
| `apps/admin`   | `@zentrix/app-admin`   | 8403         | `admin`（提交申请另需 `is_manager`） | 组织工作台：席位、订阅到期日、成员、席位增购/开票申请                    |
| `apps/console` | `@zentrix/app-console` | 8404         | `console`                                     | 全平台账号与班级、订阅与组织、课程审核与上下架、运行环境与执行节点、审计 |

Web 应用共享 `packages/api_client`。Admin 的 `/v1/organization/workbench` 不授予 `/v1/admin/*` 平台运维权限，后者由 Console 使用。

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
Server Action / RSC → apps/api handler
   ├── supabase.rpc("xxx", {...})          ← 公共路径：走 SECURITY DEFINER 函数 + RLS
   ├── supabase.from("t").select(...)      ← 直查：仅选 RLS + 列级 grant 允许的列
   └── admin.from("t").insert/update(...)  ← 服务端直写：注册暂存、订单创建等
```

- **RPC 优先**：用户 RPC 多在函数体内校验身份；注册、角色与订阅等服务专用写入另见 [RPC 目录](./rpc-catalog.md)。
- **直查**：只读页面用 `.from().select()` 读**已授予列**（见 [`database.md` 列级授权矩阵](./database.md#列级授权矩阵)）。`content_markdown`、`correct_answer`、`test_config` 等敏感列**不在** grant 中，只能经 RPC 读。
- **服务端特权**：API 使用 service_role 读写注册、组织、授权、订单及执行节点等数据。Web 应用不能直连。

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
2. 服务专用 RPC 依赖 EXECUTE 授权与 API 的身份检查，不能假定每个函数都会复核 `auth.uid()`。
3. `assessment_questions.correct_answer` / `test_config`、`lessons.content_markdown`、`tasks.notebook_template` / `test_config` 等"答案/内容"列对 `authenticated` **无 SELECT grant**，只能经 `get_*` / `teacher_get_*` RPC 读（RPC 对学生剥离答案/测试源）。
4. 执行器沙箱是 fail-closed：节点未通过安全认证（`security_attested`、seccomp 摘要、rootless 等）则 `isExecutionAvailable` 返回 false，提交/运行被拒。

## 部署形态

- **六个 Next.js 应用** → Vercel，各自独立项目，Root Directory 选 `apps/<name>`，打开 "Include files outside the root directory"（依赖 `packages/*`）。`apps/api` 的 service-role key 仅在服务端注入；Web 端配置 API 地址、共享 cookie 父域与站点入口。
- **Supabase** → 自托管，开放账户目标配置 `DISABLE_SIGNUP=false`、`ENABLE_EMAIL_AUTOCONFIRM=false`；统一账户和 Console 开户另走 Auth 管理接口。
- **执行器** → 独立节点（rootless Docker + seccomp），`SUPABASE_URL`（HTTPS）、`SUPABASE_SERVICE_ROLE_KEY`、`ZENTRIX_EXECUTION_NODE_KEY`。

详见 [`docs/dev/deployment-env.md`](../deployment-env.md)。

## 不存在的接口面

为避免误解，以下是**当前未实现**的接口：

- **第三方支付接入**：已预留 `POST /v1/payments/webhook/:provider`，当前仅注册 `manual`，拒绝回调；爱发电等待审核。
- **Realtime**：`config.toml` 开启但代码未使用；前端用轮询。
- **课程包导入/导出**：无 RPC、无 schema、无 UI、无 CLI。
- **GraphQL**：`config.toml` 暴露 `graphql_public` schema，但应用未使用。
