# 系统接口文档（System API）

本目录描述 ZENTRIX 当前的**全部 API 接口面**：前端（三个 Next.js 应用）如何与后端（Supabase）和数据库（PostgreSQL RPC / 表 + RLS）交互，以及执行器（`services/executor`）如何消费同一个数据库。

> 本文档面向贡献者，记录的是**当前实现**（分支 `dev`，最近迁移 `20261129171643_clarify_job_limit_description.sql`）。它不是产品路线图，也不承诺兼容性。如果迁移或代码变更，请同步更新对应小节。

## 目录结构

| 文档 | 覆盖范围 |
| --- | --- |
| [`architecture.md`](./architecture.md) | 三端 + Supabase + 执行器的整体拓扑、请求边界、信任边界、部署形态 |
| [`auth-and-session.md`](./auth-and-session.md) | 登录、会话刷新、角色与状态校验、`must_change_password` 流、`createAdminClient` 的使用边界 |
| [`database.md`](./database.md) | 全部 `public.*` 表、枚举、唯一约束、索引、RLS 策略一览、列级授权矩阵 |
| [`rpc-catalog.md`](./rpc-catalog.md) | 全部 `public.*` / `private.*` 函数：签名、返回类型、语言、`security definer`、授予角色、校验规则、错误码 |
| [`server-actions.md`](./server-actions.md) | 三个应用 `app/actions/*` 的每个 Server Action：入参、调用路径、RPC/表写入、`revalidatePath`、状态返回 |
| [`executor-service.md`](./executor-service.md) | 执行器角色、节点认证、测试/运行队列、沙箱契约、心跳、租约 |
| [`storage.md`](./storage.md) | 三个私有桶、路径约定、RLS 策略、签名 URL 使用 |
| [`interaction-patterns.md`](./interaction-patterns.md) | 端到端场景：登录、读课、测验、Notebook 保存/运行/提交/批改、课程审核与发布、管理员停用 |

## 关键事实速览

- **三个 Next.js 应用**（`apps/student` `apps/teacher` `apps/moderator`）共享**同一个**自托管 Supabase 实例；每个应用独立部署到 Vercel，端口 8401/8402/8403 仅用于本地开发。
- **没有 REST 路由**：`apps/*/app/**/route.ts` 不存在。所有写入通过 Next.js Server Actions；Server Actions 调用 Postgres RPC 或（管理员端）服务端直连表。
- **没有 Realtime / WebSocket**：前端轮询 `execution_runs`（`setInterval` 1.2s）和 `router.refresh()`（3s）模拟"实时"。`supabase/config.toml` 虽开启 `[realtime]`，但代码未使用。
- **两类 Supabase 客户端**：
  - `createClient()`（`@supabase/ssr` `createServerClient`，publishable key + cookie）—— 服务端组件/Action/中间件。
  - `createAdminClient()`（`@supabase/supabase-js`，service_role key，`persistSession:false`）—— **仅**用于 5 类 service_role-only 操作（见 [`auth-and-session.md`](./auth-and-session.md#service_role-的使用边界)）。
- **所有 `public.*` 函数都是 `security definer` + `set search_path = ''`**，并在体内用 `auth.uid()` / `private.is_active_*()` 做二次校验；授予角色只是"门"，函数体才是"锁"。
- **错误码约定**：`42501` 权限不足 / `22023` 入参非法 / `55000` 业务前置条件不满足 / `P0002` 实体不存在 / `28000` 未认证 / `23505` 唯一冲突（乐观锁/幂等）。前端将 `55000` 映射为 `unavailable`，`23505` 映射为 `pending`/`conflict`。
- **执行器是唯一的 `service_role` 外部消费者**：它通过 `executor_*` RPC 拉取/完成作业，与 Server Action 共享同一张 `execution_runs` / `test_runs` 表，但前端从不直接调用 `executor_*`。
- **隐藏 pytest 已暂停**（`20261129163559_pause_pytest_mode.sql`）：含隐藏 pytest 用例的任务在提交时被 `server_submit_notebook_snapshot` 直接拒绝；io 模式仍可用。
- **AGPL-3.0-only**：见 [`docs/licensing.md`](../../licensing.md)。

## 如何阅读

1. 先读 [`architecture.md`](./architecture.md) 建立整体心智模型。
2. 修改数据库时对照 [`database.md`](./database.md) + [`rpc-catalog.md`](./rpc-catalog.md)。
3. 新增/修改 Server Action 时，先在 [`server-actions.md`](./server-actions.md) 登记，再确认 [`rpc-catalog.md`](./rpc-catalog.md) 是否已有对应 RPC。
4. 调试执行相关问题时，[`executor-service.md`](./executor-service.md) + [`interaction-patterns.md`](./interaction-patterns.md#代码运行) 是入口。

## 维护约定

- 任何新增/修改 `public.*` 或 `private.*` 函数的迁移，必须同步更新 [`rpc-catalog.md`](./rpc-catalog.md)。
- 任何新增表或 RLS 策略，必须同步更新 [`database.md`](./database.md)。
- 任何新增 Server Action，必须同步更新 [`server-actions.md`](./server-actions.md)。
- 错误码、客户端类型、轮询间隔等"契约"变更，更新对应文档并在 PR 描述中标注。
