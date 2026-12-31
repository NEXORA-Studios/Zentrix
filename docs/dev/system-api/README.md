# 系统接口文档（System API）

本目录描述 ZENTRIX 当前的**全部接口面**：主站与四个 Web 子站如何经 `apps/api`（HTTP + JWT 透传）访问 Supabase/Postgres（RPC、表 + RLS），以及执行器（`services/executor`）如何消费同一个数据库。

> 面向贡献者，记录的是**当前仓库实现**。基线：HEAD `ff7bacf`（2026-12-30），迁移至 `20261228212511_scope_learning_writes_to_class_grant.sql`（共 48 个迁移文件）。本文档不是部署证明，也不承诺兼容性；迁移或代码变更后请同步更新对应小节。

## 目录

| 文档 | 覆盖范围 |
| --- | --- |
| [`architecture.md`](./architecture.md) | 六应用拓扑、请求边界、workspace 路由、信任边界、部署形态 |
| [`auth-and-session.md`](./auth-and-session.md) | 登录/注册/邮箱验证/角色激活、共享会话与刷新、`must_change_password`、service_role 边界 |
| [`api-surface.md`](./api-surface.md) | `apps/api` 全部路由：方法、鉴权、入参、返回、错误码 |
| [`database.md`](./database.md) | 全部 `public.*` 表、枚举、约束、索引、RLS 与授权要点 |
| [`rpc-catalog.md`](./rpc-catalog.md) | 全部 `public.*` / `private.*` 函数：签名、返回、安全属性、授权与用途 |
| [`server-actions.md`](./server-actions.md) | Web 应用 `app/actions/*` 的 Server Action 清单与调用路径 |
| [`executor-service.md`](./executor-service.md) | 执行器角色、节点认证、三类队列、沙箱契约、心跳与租约 |
| [`storage.md`](./storage.md) | Supabase Storage 私有桶、路径约定、RLS 策略与签名访问 |
| [`interaction-patterns.md`](./interaction-patterns.md) | 登录、学习、检测、Notebook、批改、审核、组织工作台、订阅等端到端流程 |

其他文档：[会员/注册/订阅 PRD](../membership-and-registration-prd.md) · [对齐清单](../platform-alignment-checklist.md) · [部署环境变量](../deployment-env.md)。

## 关键事实速览

- **六个 Next.js 应用**：`apps/site`（3000）、`apps/student`（8401）、`apps/teacher`（8402）、`apps/admin`（8403）、`apps/console`（8404）、`apps/api`（8400）。Web 端不持有任何 Supabase key，全部经 `apps/api` 访问数据。
- **REST 路由只存在于 `apps/api`**：`apps/api/app/route.ts`、`app/v1/[...path]/route.ts`、`app/v1/workspace/[workspace]/[...path]/route.ts`。Web 端 Server Action 只做表单/页面胶水，经 `@zentrix/package-api_client` 调 API。
- **共享会话 cookie**：`zentrix.session`（httpOnly，主站与四端共用，域由 `ZENTRIX_COOKIE_DOMAIN` 控制）；`packages/api_client/src/server.ts` 在过期前 30 秒自动经 `/v1/auth/refresh` 刷新。会话令牌是 Supabase access/refresh token。
- **Workspace 路径**：四个工作台页面路径显式为 `/workspace/<segment>/...`（student/teacher/admin 的 segment 为 `personal`/组织 UUID，Console 固定为 `console`）；教师账号级课程库/订阅与 site 个人中心保持无 workspace（`/courses`、`/settings`、`/profile`）。旧 `/portal` 与 `/workspace/:workspace/portal/*` 已直接 404。API 的 workspace 前缀为 `/v1/workspace/<segment>/<area>/...`（student/teacher/organization），Console 的 API 也使用 `/v1/workspace/console/admin/*`（`/v1/admin/*` 仍保留为平台级兼容入口）；路径只选择上下文，不授予权限。
- **没有 Realtime / WebSocket**：前端使用轮询与 `router.refresh()`（Notebook 运行状态轮询 1.4 秒，Notebook 自动保存 800ms 防抖，页面刷新轮询 3 秒）。`supabase/config.toml` 中的 `[realtime]` 未被业务代码使用。
- **Supabase key 只在 `apps/api` 与 `services/executor`**：`apps/api` 用 anon key + 用户 JWT（RLS 生效）以及 service_role（注册激活、账号管理、订阅/组织、审计、入队、执行闸等）。执行器通过 service_role 调用 `executor_*` RPC。
- **错误返回**：统一 `{ error: { code, message } }`。业务错误码与数据库错误码映射见 [`api-surface.md`](./api-surface.md#错误约定)（`42501`→forbidden、`22023`→invalid_request、`23505`→conflict、`55000`→unavailable、`P0002`→not_found 等）。
- **隐藏 pytest**：当前代码中不存在“一律拒绝”的开关；提交与领取时要求存在 `hidden_test_isolation_verified = true` 的执行节点（见 `20261211150000`–`20261211170000`、`20261228212511` 等迁移）。是否有节点已通过该认证属于部署状态，仓库本身不能证明；不要把迁移中的条件门禁理解为已验收。
- **许可**：AGPL-3.0-only，见 [`docs/licensing.md`](../../licensing.md)。

## 如何阅读

1. 先读 [`architecture.md`](./architecture.md) 建立整体心智模型。
2. 改数据库时对照 [`database.md`](./database.md) + [`rpc-catalog.md`](./rpc-catalog.md)。
3. 新增/修改 Server Action 前先在 [`server-actions.md`](./server-actions.md) 登记，并确认 [`rpc-catalog.md`](./rpc-catalog.md) / [`api-surface.md`](./api-surface.md) 有对应入口。
4. 调试执行问题时从 [`executor-service.md`](./executor-service.md) + [`interaction-patterns.md`](./interaction-patterns.md#notebook-运行与提交) 入手。

## 维护约定

- 新增/修改 `public.*` 或 `private.*` 函数：同步 [`rpc-catalog.md`](./rpc-catalog.md)。
- 新增表、枚举、RLS 策略或授权变更：同步 [`database.md`](./database.md)（涉及 Storage 时同步 [`storage.md`](./storage.md)）。
- 新增/修改 Server Action：同步 [`server-actions.md`](./server-actions.md)。
- 新增/修改 HTTP 路由或 DTO（`packages/api_client/src/types.ts`）：同步 [`api-surface.md`](./api-surface.md)。
- 环境变量变更：同步 [`deployment-env.md`](../deployment-env.md)。
