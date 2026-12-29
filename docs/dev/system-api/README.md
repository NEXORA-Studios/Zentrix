# 系统接口文档（System API）

本目录描述 ZENTRIX 当前的**全部 API 接口面**：主站与四个 Web 子站经 `apps/api`（HTTP + JWT 透传）访问 Supabase 与 Postgres（RPC / 表 + RLS），以及执行器（`services/executor`）如何消费同一个数据库。

> 本文档面向贡献者，记录的是**仓库实现**（会员相关核对基线 `7ed0e1b`，最近迁移 `20261226140840_atomic_api_writes.sql`，非部署证明）。它不是产品路线图，也不承诺兼容性。如果迁移或代码变更，请同步更新对应小节。

## 目录结构

| 文档                                                   | 覆盖范围                                                                                                 |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| [`architecture.md`](./architecture.md)                 | 主站及四端 + API + Supabase + 执行器的整体拓扑、请求边界、信任边界、部署形态                                   |
| [`api-surface.md`](./api-surface.md)                   | `apps/api` 全部路由：方法、鉴权、入参、返回类型、错误码                                                  |
| [`auth-and-session.md`](./auth-and-session.md)         | 登录、会话刷新、角色与状态校验、`must_change_password` 流、service_role 的使用边界                       |
| [`database.md`](./database.md)                         | 全部 `public.*` 表、枚举、唯一约束、索引、RLS 策略一览、列级授权矩阵                                     |
| [`rpc-catalog.md`](./rpc-catalog.md)                   | 全部 `public.*` / `private.*` 函数：签名、返回类型、语言、`security definer`、授予角色、校验规则、错误码 |
| [`server-actions.md`](./server-actions.md)             | Web 应用 `app/actions/*` 的主要 Server Action：入参、调用路径、RPC/表写入、`revalidatePath`、状态返回    |
| [`executor-service.md`](./executor-service.md)         | 执行器角色、节点认证、测试/运行队列、沙箱契约、心跳、租约                                                |
| [`storage.md`](./storage.md)                           | 三个私有桶、路径约定、RLS 策略、签名 URL 使用                                                            |
| [`interaction-patterns.md`](./interaction-patterns.md) | 端到端场景：登录、读课、测验、Notebook 保存/运行/提交/批改、课程审核与发布、管理员停用                   |

## 关键事实速览

- **六个 Next.js 应用**：主站（`apps/site`，端口 3000）、四个子站（`apps/student` `apps/teacher` `apps/admin` `apps/console`，端口 8401/8402/8403/8404）与 API（`apps/api`，端口 8400）；Web 端不持有 Supabase key，全部经 `apps/api` 访问数据库。
- **REST 路由只在 `apps/api`**：`apps/api/app/**/route.ts` 是唯一 HTTP 面；Web 端 Server Actions 作为表单/页面胶水，调用 `packages/api_client` 访问 API，不再直接碰 Postgres。
- **Workspace 路径**：组织使用 `/workspace/<uuid>/portal/...`，个人使用 `/workspace/personal/portal/...`；官网工作空间详情以 `/profile` 代替 `/portal`（平台个人中心使用 `/workspace/platform/profile`，Console 入口不变）。旧页面的 `workspace`、组织端 `organizationId` 书签重定向到路径，保留分页和搜索。API 客户端对带上下文的请求使用 `/workspace/<uuid 或 personal>/v1/teacher/...` 或 `/v1/student/...`（同一前缀），组织工作台及申请使用 `/workspace/<uuid>/v1/organization/workbench...`；旧 `/v1` API 调用仍兼容。路径只选择上下文，不授予成员、角色或资源权限。
- **没有 Realtime / WebSocket**：前端轮询 `execution_runs`（`setInterval` 1.2s）和 `router.refresh()`（3s）模拟"实时"。`supabase/config.toml` 虽开启 `[realtime]`，但代码未使用。
- **Supabase key 只存在于 `apps/api` 与 `services/executor`**：`apps/api` 用 anon key + 用户 JWT（RLS 生效）和 service_role key（注册激活、组织订阅、账号管理、审计、入队和执行闸等）；Web 端零 Supabase 依赖。
- **RPC 权限按函数核对**：用户 RPC 常以 `security definer` 校验身份；原子写入 `server_*` 使用 `security invoker` 和 `service_role` 专用授权，由 API 确认调用者。
- **错误码约定**：`42501` 权限不足 / `22023` 入参非法 / `55000` 业务前置条件不满足 / `P0002` 实体不存在 / `28000` 未认证 / `23505` 唯一冲突（乐观锁/幂等）。前端将 `55000` 映射为 `unavailable`，`23505` 映射为 `pending`/`conflict`。
- **执行器是唯一的 `service_role` 外部消费者**：它通过 `executor_*` RPC 拉取/完成作业，与 Server Action 共享同一张 `execution_runs` / `test_runs` 表，但前端从不直接调用 `executor_*`。
- **隐藏 pytest**：`20261129163559` 曾暂停；`20261211150000` 至 `20261211170000` 增加隔离认证与有条件的提交、领取，不能按旧迁移推断一律拒绝。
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
