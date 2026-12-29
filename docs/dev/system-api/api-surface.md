# ZENTRIX API 面（apps/api）

> 一个薄 HTTP 层，把主站与四个子站与 Postgres/执行器之间的调用收敛到单一入口。
> 本文是 `packages/api_client/src/types.ts` 的配套文档；**任何 DTO 变更必须同步两处**。

## 定位与边界

```
浏览器 ──(Server Action)──> apps/* (Next.js) ──HTTP JSON──> apps/api (Next route handlers) ──Supabase(RPC/RLS)──> Postgres 17
                                                              │
                                                              └──service_role：注册、组织、订单、审计、入队等 ┄┄┄┄┄┄> 执行器(executor_*)
```

- **鉴权**：Bearer JWT（Supabase access token）透传。`apps/api` 用 anon key + 该 token 查 `get_my_profile`
  校验角色（`profile.roles` 为多角色集合，可为空，不能只看主角色）；Postgres 侧 RLS / `SECURITY DEFINER` 函数仍是最终授权门。
- **会话**：主站与四端把 access/refresh token 放在 httpOnly cookie（`zentrix.session`，见 `packages/api_client/src/server.ts`），
  过期自动经 `/v1/auth/refresh` 换新。web 端**不再持有任何 Supabase key**。
- **特权**：`SUPABASE_SERVICE_ROLE_KEY` 只存在于 `apps/api` 与 `services/executor`。`apps/api` 在注册激活、组织订阅与支付、
  账号管理（单个创建 / CSV 导入、重置密码、改密清标记+审计）、`server_*` 入队、`execution_nodes` 读取（执行闸）时使用。
- **错误**：统一 `{ error: { code, message } }`。`code` 枚举见 `packages/api_client/src/types.ts` 的 `ErrorCode`；
  数据库错误码按 `docs/dev/system-api/README.md` 约定映射（42501→403、55000→409、23505→409、P0002→404 等）。

## 路由总表

- 鉴权要求：`public` 无需登录；表中 `public（解析 token）` 指路由未指定角色但 handler **要求登录**；`student/teacher/admin/console` = 对应角色，403 `wrong_role`；
  改密相关端点 `allowPasswordChange`。
- 所有 JSON 请求体上限 12MB；响应 `cache-control: no-store`。

### 身份 `v1/auth/*`

| 方法与路径                                    | 鉴权                 | 说明                                                                                                                                                                                                                                                                                                                              |
| --------------------------------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /v1/auth/login`                         | public               | `{username, password, mode?, app?}`（open 传邮箱，unified 传用户名） → `{session, profile}`；`app` 可选 `student/teacher/admin/console`，分别要求角色集合含 `student/teacher/admin/console`；省略 `app` 时不校验子站角色。失败 401 `invalid_credentials` / 403 `wrong_role`（按 `profile.roles` 判定）                                                                     |
| `POST /v1/auth/register`                      | public               | 两种模式：`mode=unified` → `{mode, username, displayName, password, registrationKey}`（无邮箱，Auth 自动使用 `username@app.zentrix`）；`mode=open` → `{mode, username, displayName, email, password}`（无 Key，邮箱验证）。注册只创建账号，不激活任何角色；返回 `{status: verification_sent\|active, message}`；5 次/小时/IP 限流 |
| `POST /v1/auth/verify-email` | public | `{email, token}`（8 位数字字符串）→ `{status:"ok", message}`；验证码通过后完成待注册开户，须再登录 |
| `POST /v1/auth/resend-confirmation` | public | `{email}` → `{status:"ok", message}`；重发独立限流 5 次/小时/IP，不保证送达 |
| `GET /v1/roles/me`、`POST /v1/roles/activate` | public（解析 token） | `{activeRoles, pendingRoles}` / `{role: student\|teacher}` → `{status:"activated", role}`；激活学员时校验 Key/席位并入班，激活教师时发放 7 天试用                                                                                                                                                                                 |
| `POST /v1/auth/refresh`                       | public               | `{refreshToken}` → `{session}`                                                                                                                                                                                                                                                                                                    |
| `POST /v1/auth/logout`                        | public（解析 token） | 撤销当前 token（service_role）                                                                                                                                                                                                                                                                                                    |
| `GET /v1/auth/me`                             | public（解析 token） | `{profile}`；供 cookie 会话校验                                                                                                                                                                                                                                                                                                   |
| `PATCH /v1/auth/profile`                      | public（解析 token） | `multipart/form-data`：`displayName`、`email`（仅开放账户可改，会同步更新 Auth 登录邮箱）、`removeAvatar`（可选）、`avatar`（PNG/JPEG/WebP/GIF ≤2 MB）；也接受 JSON 文本字段。头像写入 Vercel Blob，返回 `{profile}`；统一账户传入 email 会被拒绝                                                                                                                                                              |
| `POST /v1/auth/password`                      | public（解析 token） | `{password, currentPassword?}`；改密（Supabase secure password change 需要当前密码）+ 清除 `must_change_password` + 审计；Supabase 错误消息原样返回                                                                                                                                                                                    |

### 订阅与授权 `v1/subscriptions/*` / `v1/entitlements/*`

| 方法与路径                            | 鉴权                 | 说明                                                                                                                                                                   |
| ------------------------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /v1/subscriptions/plans`         | public               | `{plans: Plan[]}`（仅 is_public）                                                                                                                                      |
| `GET /v1/entitlements/me`             | public（解析 token） | `{entitlement: Entitlement}`；含 `readOnly`、套餐、到期日                                                                                                              |
| `GET /v1/subscriptions/orders`        | public（解析 token） | `{orders: PaymentOrder[]}`（本人最近 50 条）                                                                                                                           |
| `POST /v1/subscriptions/orders`       | public（解析 token） | `{planCode, billingCycle: monthly\|yearly}` → `{order, instructions, checkoutUrl}`；经 `PaymentProvider` 适配器（默认 `manual`，可用 `ZENTRIX_PAYMENT_PROVIDER` 指定） |
| `POST /v1/payments/webhook/:provider` | public               | Provider 回调入口：验签 → 解析 → 幂等推进订单与订阅；manual 拒绝所有回调                                                                                               |

**只读闸门**：学员保存/运行/提交/章节检测提交与运行，以及教师建课/保存版本/课时/任务/开课/评分等写接口，在调用 RPC 前统一 `assertWritable`；订阅到期、取消、暂停或无订阅时返回 `403 forbidden`。`Entitlement` 额外返回 `seatsUsed` / `daysRemaining` / `pauseReason`。Web 端在教师/学员门户顶部显示只读/即将到期提示。

**基线限制**：授权查询正常但无订阅时只读；`loadEntitlement` 捕获查询异常时仍回落可写 `legacy`。历史组织记录可能遮挡个人订阅。人工支付是唯一已注册 Provider，爱发电等待审核。

**平台运维权限**：`/v1/admin/*` 路由要求角色集合含 `console`（平台运维）；拥有 `console` 角色时跳过 `course_review` / `audit_log` 等功能门。组织工作台 `/v1/organization/workbench*` 要求角色集合含 `admin`（组织管理员）。

### 学员 `v1/student/*`

| 方法路径                                      | 返回类型                                                                             |
| --------------------------------------------- | ------------------------------------------------------------------------------------ |
| `GET overview`                                | `StudentOverview`（我的课程 + 近期任务 + 最新反馈）                                  |
| `GET courses`                                 | `StudentCourseList`                                                                  |
| `GET courses/:offeringId`                     | `StudentCourseDetail`（目录 + 任务 + 访问状态）                                      |
| `GET courses/:offeringId/lessons/:lessonSlug` | `StudentLessonDetail`（内容、附件签名 URL、章节检测含编程题、写 `learning_records`） |
| `GET courses/:offeringId/tasks/:taskSlug`     | `StudentTaskDetail`（工作区、执行可用性、提交/测试/反馈）                            |
| `GET classes`                                 | `StudentClassList`                                                                   |
| `PUT notebook`                                | `SaveNotebookResult`（保存草稿，revision 乐观锁）                                    |
| `POST notebook/run`                           | `RunRequestResult`（入队执行）                                                       |
| `GET notebook/run/:runId`                     | `RunStatus`（轮询）                                                                  |
| `POST notebook/submit`                        | `SubmitNotebookResult`（入队自动测试）                                               |
| `POST lesson-check`                           | `LessonCheckResult`（含编程题时必须带 `runId`）                                      |
| `POST lesson-check/run`                       | `LessonCheckRunRequestResult`（入队编程题判分）                                      |
| `GET lesson-check/run/:runId`                 | `LessonCheckRunStatus`（轮询；仅返回公开用例）                                       |

Notebook 文档在保存、运行和提交时统一校验：最多 100 个单元，至少保留一个单元；可编辑单元可增删和排序，锁定模板单元必须保留原文、类型及相对顺序。新增单元必须标记 `metadata.zentrix.editable=true`（或 `zentrix:answer` tag），服务端会清理输出与非模板元数据。单元 ID 不可重复，新增 ID 仅支持 1–80 位字母、数字、下划线和短横线。

### 教师 `v1/teacher/*`

| 方法路径                                                                                                                                              | 返回类型                                                         |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `GET overview`                                                                                                                                        | `TeacherOverview`                                                |
| `GET/POST courses`                                                                                                                                    | 列表 / `{courseId}`                                              |
| `GET/PATCH courses/:courseId`                                                                                                                         | `TeacherCourseDetail` / `{status:"ok"}`                          |
| `POST courses/:courseId/versions`                                                                                                                     | `{versionId}`                                                    |
| `GET courses/:courseId?versionId=:versionId`                                                                                                          | `TeacherCourseDetail`（指定版本的完整只读预览数据）              |
| `GET courses/:courseId/versions`                                                                                                                      | `TeacherCourseVersionList`（按版本号倒序）                       |
| `POST courses/:courseId/submit-review`                                                                                                                | `{status:"ok"}`                                                  |
| `PATCH versions/:versionId`、`POST versions/:versionId/lessons`、`POST versions/:versionId/lessons/:lessonId/check`、`POST versions/:versionId/tasks` | `{status:"ok"}`                                                  |
| `GET classes`                                                                                                                                         | `TeacherClassList`（含学员进度、开课规则、可分配版本）           |
| `POST offerings`、`PUT offerings/:offeringId/rules`                                                                                                   | `{status:"ok"}`                                                  |
| `GET grading`                                                                                                                                         | `TeacherGradingList`                                             |
| `GET/POST grading/:submissionId`                                                                                                                      | `TeacherSubmissionDetail` / `{status:"ok"}`（评分）              |
| `GET/POST registration-keys`、`POST registration-keys/:keyId/revoke`                                                                                  | `TeacherRegistrationKeyList` / `{keyId, code}` / `{status:"ok"}` |

课程详情不传 `versionId` 时保持原有行为，返回最新版本。传入 `versionId` 时必须属于该课程，否则返回 `404 not_found`；无效 UUID 返回 `400 invalid_request`。版本列表与指定版本详情均要求教师拥有该课程的编辑权限，包含检测答案、隐藏测试等教师专用内容，不对学员开放。`TeacherCourseVersionList.versions` 每项包含 `id`、`versionNumber`、`status`、`title`、`description`、`createdAt`、`publishedAt`。

`POST courses/:courseId/versions` 返回新创建的草稿 `versionId`。教师端从创建新版本表单提交后跳转至 `/portal/courses/:courseId/:versionId/edit`。

教师端课程路由：`/portal/courses/:courseId` 跳转到最新版本（草稿跳到 `/edit`，其他状态跳到只读预览）；`/portal/courses/:courseId/:versionId` 始终为只读预览；仅最新草稿可通过 `/portal/courses/:courseId/:versionId/edit` 编辑。版本预览不改变班级已安排的版本。

### 组织工作台 `v1/organization/*`（Admin）

| 方法路径 | 说明 |
| --- | --- |
| `GET workbench` | 返回 `{organization, isManager, members, requests}`，无组织时 `organization=null`。按管理员优先、加入时间升序取一个组织；非经理仅见本人申请。 |
| `POST workbench/requests` | `{organizationId, kind, requestedSeatLimit?, invoiceTitle?, taxId?, contactEmail?, note?}` → `{status:"ok", requestId}`；目标组织须有有效 `is_manager` 关系，类型 `seat_purchase` 或 `invoice`。 |

工作台成员、申请查询分别限制 2000、100 条；Console 组织、成员、申请查询分别限制 200、2000、300 条。不要用返回列表长度推断完整总数。

### 平台运维 `v1/admin/*`（Console）

| 方法路径                                                                                                          | 返回类型                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `GET overview`                                                                                                    | `AdminOverview`                                                                                               |
| `GET users?q=`、`POST users`（`{mode?: unified/open, username, displayName, email?, role: student/teacher/admin, organizationId?}`；open 必须提供真实 email，admin 必须指定 organizationId） | `AdminUserList` / `{userId, mode, username, displayName, email, role, organizationId, temporaryPassword}` |
| `PATCH users/:userId/status`、`POST users/:userId/password-reset`                                                 | `{status:"ok"}` / `{temporaryPassword}`                                                                       |
| `PATCH users/:userId/roles`（`{roles, reason}`）                                                                  | `{status:"ok"}`（多角色集合 `student/teacher/admin/console`，保护最后一名启用平台运维）                       |
| `GET/POST organizations` | 组织、成员、订阅及申请概览 / 新增或编辑 → `{status:"ok", organizationId}` |
| `PUT organizations/:organizationId/members`、`PUT organizations/:organizationId/managers` | `{userId, assign, reason}` / `{userId, isManager, reason}` → `{status:"ok"}` |
| `POST organizations/requests/:requestId/resolve` | `{approve, note?}` → `{status:"ok"}`；审批通过增购时写入申请的目标上限，开票仍人工处理 |
| `GET/POST classes`、`PUT classes/:classId/memberships`                                                            | `AdminClassList` / `{status:"ok"}`                                                                            |
| `POST accounts/csv/preview`、`POST accounts/csv/import`                                                                                                       | `CsvPreviewResult` / `CsvImportResult`（CSV 列：`username, display_name, role, organization_id, account_mode, email`；open 必须 email，admin 必须 organization_id） |
| `GET courses`、`GET courses/versions/:versionId`                                                                  | `AdminCourseList` / `AdminVersionDetail`                                                                      |
| `POST courses/versions/:versionId/review`、`PATCH courses/:courseId/status`、`PATCH offerings/:offeringId/status` | `{status:"ok"}`                                                                                               |
| `GET runtime`                                                                                                     | `AdminRuntime`（环境/节点/队列/配置 + 并发上限）                                                              |
| `POST runtime/environments`、`PATCH runtime/environments/:environmentKey/status`、`PUT runtime/settings`          | `{status:"ok"}`                                                                                               |
| `GET settings`                                                                                                    | `AdminSettings`（运行配置 + 审计）                                                                            |
| `GET/POST subscriptions`、`PATCH subscriptions/:subscriptionId`                                                   | `AdminSubscriptions` / `{status:"ok", subscriptionId}` / `{status:"ok"}`（人工授予/续期/取消/暂停/恢复/到期） |
| `POST orders/:orderId/confirm`、`POST orders/:orderId/cancel`                                                     | `{status:"ok"}`（人工确认收款 → 开通/续期；取消待确认订单）                                                   |

## 客户端

- `packages/api_client`：`createApiClient({baseUrl, getToken, onUnauthorized})`（浏览器/任意 JS）与
  `createServerApi({baseUrl, store})`（服务端 + httpOnly cookie 会话 + 自动刷新）。
- 主站与四端统一走 `apps/*/lib/api.ts` → `createRequestApi()`；页面在 RSC 里调 `require<Role>()` 并通过
  `session.api.*` 读数据，Server Action 通过 `session.api.*` 写数据。
