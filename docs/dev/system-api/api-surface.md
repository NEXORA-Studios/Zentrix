# API 接口面（apps/api）

> 基线 HEAD `ff7bacf`（2026-12-30）。路由定义在 `apps/api/src/routes.ts`，分发器在 `src/router.ts`，处理器在 `src/handlers/*`。**共 86 条路由**（含同一路径不同方法）。类型定义见 `packages/api_client/src/types.ts`；改 DTO 属于破坏性变更，需同步本文。

## 入口与通用约定

| 入口 | 作用 |
| --- | --- |
| `GET /`（`apps/api/app/route.ts`） | 服务信息 `{ service, version, configured, docs }`；`configured` 表示三个 Supabase 环境变量齐全。 |
| `/v1/[...path]` | 所有业务路由；无 workspace 上下文。 |
| `/v1/workspace/<personal|uuid|console>/<area>/...` | 带 workspace 上下文；`workspace` 允许 `teacher`、`student`、`organization` 三个 area；`console` 段仅允许 `admin` area。`organization` 区域禁止 `personal` 或 `?organizationId=`；任何 workspace 路由禁止 `?workspace=`。校验失败返回 400。 |

- **鉴权**：`Authorization: Bearer <accessToken>`。`public` 路由不预鉴权（部分 handler 内部仍会 `authenticate`：`/v1/auth/me`、`profile`、`password`、`roles/*`、`entitlements/me`、`subscriptions/orders`、`auth/workspaces` 等）；`user` 路由在分发前用 `authenticateRole(role)` 校验角色。`must_change_password` 账号在非放行路由返回 `password_change_required`。
- **请求体**：JSON 对象（个别路由为 `multipart/form-data` 或原始 CSV 字符串），最大 **12 MiB**；空 body 或非对象 400；`content-type: application/json`。
- **响应**：`{...}` JSON 且 `cache-control: no-store`；`204` 无 body（如登出）。
- **路径参数**：UUID 校验失败 400；`slug` 须匹配 `^[a-z0-9-]{2,100}$`。
- **CORS / CSRF**：API 为同源/服务端调用设计，未设置浏览器 CORS 头；浏览器不直连 API 的 Supabase key。
- **Workspace API 调用形式**：客户端统一使用 `/v1/workspace/<workspace>/<area>/...`（例如 `GET /v1/workspace/<ws>/student/overview`、`GET /v1/workspace/console/admin/users`）；下表 `student/teacher/organization/admin` 行中的 `/v1/<area>/...` 为内部路由后缀，实际调用需带 `/v1/workspace/<workspace>` 前缀（教师账号级页面调用的 `/v1/teacher/*` 仍为无 workspace 兼容入口）。
- **分页**：Console 的 `GET /v1/workspace/console/admin/{users,classes,courses,organizations,subscriptions}` 支持 `page`/`pageSize`（默认 25，最大 100），多列表接口支持 `reviewPage`、`requestPage`、`orderPage`；响应附带 `pagination` / `reviewPagination` / `requestPagination` / `orderPagination`。`GET /v1/organization/workbench?memberQuery=&memberPage=` 继续使用 25 条/页成员分页；其余摘要列表按页面用途截断。
- 仅 `GET /v1/teacher/classes?workspace=`、`GET /v1/student/*?workspace=` 等保留旧 `workspace` 查询兼容（具体以 handler 为准），新链接由 Web 侧 `proxy.ts` 重定向到 workspace 路径。

### 错误约定

响应体固定为 `{ "error": { "code": <ErrorCode>, "message": string } }`。

| 业务错误码 | HTTP | 含义 |
| --- | --- | --- |
| `invalid_request` | 400 | 入参非法/缺字段/路径非法 |
| `invalid_credentials` | 401 | 用户名或密码错误 |
| `unauthorized` | 401 | 缺少/无效会话 |
| `forbidden` | 403 | 无权限/账号被停用/签名错误 |
| `wrong_role` | 403 | 账号非该应用所需角色 |
| `password_change_required` | 403 | 必须先修改密码 |
| `not_found` | 404 | 资源不存在/未知端点 |
| `conflict` | 409 | 冲突（重复用户名/邮箱、状态变化、名额等） |
| `pending` | 409 | 已有在途请求 |
| `unavailable` | 409 | 前置条件不满足（无可用执行环境、席位满、会话冲突等） |
| `has_errors` / `partial_import` | 200 业务状态 | CSV 导入预览/结果内的状态字段 |
| `rate_limited` | 429 | 频率超限 |
| `internal` | 500 | 未预期错误 |

数据库错误经 `mapDbError`（`src/http.ts`）映射：`42501`→forbidden，`28000`→unauthorized，`22023`/`22P02`/`23503`→invalid_request，`23505`→conflict，`P0002`→not_found，`55000`→unavailable，其余→500。方法不匹配 405（`{ error: { code: "invalid_request" } }`）。

## 认证与账号（`handlers/auth.ts`, `roles.ts`, `workspaces.ts`, `subscriptions.ts`）

| 方法 路径 | 鉴权 | 入参 | 返回/说明 |
| --- | --- | --- | --- |
| `POST /v1/auth/login` | 公开 | `{ username, password, app?, mode? }`；`app` ∈ student/teacher/admin/console；`mode` `unified`/`open`（缺省按是否含 `@` 判断） | `{ session: {accessToken, refreshToken, expiresAt}, profile }`；角色不匹配返回 `wrong_role`，停用 `forbidden`，未确认邮箱 `invalid_request`。 |
| `POST /v1/auth/register` | 公开 | `mode: unified` 需 `username, displayName, password, registrationKey`；`mode: open` 需 `username, displayName, password, email` | `{ status: "active" \| "verification_sent", message }`；IP 限流 5 次/小时。 |
| `POST /v1/auth/verify-email` | 公开 | `{ email, token }`（8 位数字验证码） | `{ status: "ok", message }` |
| `POST /v1/auth/resend-confirmation` | 公开 | `{ email }` | `{ status: "ok", message }`；`resend:<ip>` 限流 5 次/小时。 |
| `POST /v1/auth/refresh` | 公开 | `{ refreshToken }` | `{ session }` |
| `POST /v1/auth/logout` | Bearer | 无 | 204；撤销当前会话。 |
| `GET /v1/auth/me` | Bearer | — | `{ profile }`（允许 `must_change_password`）。 |
| `PATCH /v1/auth/profile` | Bearer | JSON 或 multipart：`displayName?, email?(仅 open), removeAvatar?, avatar?(文件 ≤2 MiB)` | `{ profile }` |
| `POST /v1/auth/password` | Bearer | `{ password, currentPassword? }` | `{ status: "ok" }`；清除强制改密并写审计。 |
| `GET /v1/auth/workspaces` | Bearer | — | `{ workspaces: AccountWorkspace[] }`（当前账号可进入的 personal/org/platform 工作空间）。 |
| `GET /v1/roles/me` | Bearer | — | `{ activeRoles, pendingRoles }`；学员待办含入班预览 `confirmation`，教师含试用说明。 |
| `POST /v1/roles/activate` | Bearer | `{ role: "student"\|"teacher", confirmation? }` | `{ status:"activated", role, trialExpiresAt? }` |
| `GET /v1/subscriptions/plans` | 公开 | — | 公开套餐列表（`plans.is_public`）。 |
| `GET /v1/entitlements/me` | Bearer | — | `{ entitlement, workspaces }`（当前生效授权与席位）。 |
| `GET /v1/subscriptions/orders` | Bearer | — | `{ orders }` 当前用户订单。 |
| `POST /v1/subscriptions/orders` | Bearer | `{ planCode, billingCycle: "monthly"\|"yearly" }` | 创建待支付订单（人工或 Provider）。 |
| `POST /v1/payments/webhook/:provider` | 公开（验签） | Provider 原始 body | 厂商回调：验签、解析事件、按 `external_order_id` 更新订单；不支持/验签失败返回错误。 |

## 组织工作台（`handlers/organizations.ts`）

| 方法 路径 | 鉴权 | 入参 | 返回/说明 |
| --- | --- | --- | --- |
| `GET /v1/organization/workbench` | Bearer + `admin` 角色 | Query：`organizationId?`（兼容旧链接）、`memberQuery?`、`memberPage?` | `OrganizationWorkbench`：可选组织列表、当前组织席位/订阅/成员页、申请与开票信息。Workspace 路由下由路径决定组织且校验 `organizationId`/workspace 权限。 |
| `POST /v1/organization/workbench/requests` | Bearer + `admin` 角色（目标组织 `is_manager` 且在有效组织） | `{ organizationId, kind: "seat_purchase"\|"invoice", requestedSeatLimit?, invoiceTitle?, taxId?, contactEmail?, note? }` | 创建申请；workspace 前缀必须与 `organizationId` 一致（否则 403）。 |

## 学员端（`handlers/student.ts`，`role: "student"`）

| 方法 路径 | 入参 | 返回/说明 |
| --- | --- | --- |
| `GET /v1/student/overview` | — | `StudentOverview`（继续学习、待办、近期任务等）。 |
| `GET /v1/student/courses` | — | `StudentCourseList`（按所在班级/offering）。 |
| `GET /v1/student/courses/:offeringId` | — | `StudentCourseDetail`（章节/任务大纲与完成状态）。 |
| `GET /v1/student/courses/:offeringId/lessons/:lessonSlug` | — | `StudentLessonDetail`；仅开放可读；附带 `files`（`course-content` 60 秒签名 URL）；记录 `learning_records.last_accessed_at`。 |
| `GET /v1/student/courses/:offeringId/tasks/:taskSlug` | — | `StudentTaskDetail`（任务说明、Notebook 草稿/提交/反馈）。 |
| `GET /v1/student/classes` | — | `StudentClassList`。 |
| `PUT /v1/student/notebook` | `{ offeringId, taskId, document, expectedRevision }` | 乐观锁保存草稿（`SaveNotebookResult`：saved/conflict/unavailable 等）。 |
| `POST /v1/student/notebook/run` | `{ offeringId, taskId, revision, document, cellIndex? }` | 入队一次性运行；返回 `{ status:"queued", runId }` 或 `pending`/`unavailable`/`error`。 |
| `GET /v1/student/notebook/run/:runId` | — | 运行状态与受限输出（`RunStatus`）。 |
| `POST /v1/student/notebook/submit` | `{ offeringId, taskId, revision, document }` | 提交快照并排自动测试：`{ status: "queued"\|"pending"\|"unavailable"\|"error" }`。 |
| `POST /v1/student/lesson-check` | `{ offeringId, checkId, answers, runId? }` | 提交章节检测（含 python 题时需带 runId），返回 `LessonCheckResult`（score/passed/题目结果）。 |
| `POST /v1/student/lesson-check/run` | `{ offeringId, checkId, answers }` | 章节编程题入队：`{ status:"queued", runId }` 或 `pending`/`unavailable`/`error`。 |
| `GET /v1/student/lesson-check/run/:runId` | — | `LessonCheckRunStatus`（各题结果与得分）。 |

## 教师端（`handlers/teacher.ts`，`role: "teacher"`）

| 方法 路径 | 入参 | 返回/说明 |
| --- | --- | --- |
| `GET /v1/teacher/overview` | — | `TeacherOverview` 教学概览与指标。 |
| `GET /v1/teacher/workspaces` | — | `{ workspaces: TeacherWorkspace[] }`（可建班/可用的个人或组织工作空间）。 |
| `GET /v1/teacher/courses` | — | `TeacherCourseList` |
| `POST /v1/teacher/courses` | `{ slug, title, summary? }` | 新建课程（`{ id }` 等，`teacher_create_course`）。 |
| `GET /v1/teacher/courses/:courseId` | Query `versionId?` | `TeacherCourseDetail`（默认当前草稿版本；`versionId` 可查特定版本/预览）。 |
| `PATCH /v1/teacher/courses/:courseId` | `{ slug, title, summary?, versionTitle, description? }` | 保存课程与草稿版本。 |
| `GET /v1/teacher/courses/:courseId/versions` | — | `TeacherCourseVersionList` |
| `POST /v1/teacher/courses/:courseId/versions` | `{ title, description? }` | 新建版本（`teacher_create_course_version`）。 |
| `POST /v1/teacher/courses/:courseId/submit-review` | — | 送审当前草稿版本。 |
| `PATCH /v1/teacher/versions/:versionId` | `{ title, description? }` | 保存版本。 |
| `POST /v1/teacher/versions/:versionId/lessons` | `{ lessonId?, slug, title, contentMarkdown, position, required, availableFrom? }` | 新增/更新章节。 |
| `POST /v1/teacher/versions/:versionId/lessons/:lessonId/check` | `{ title, passingScore, questions: [...] }` | 保存章节检测。 |
| `POST /v1/teacher/versions/:versionId/tasks` | `{ taskId?, slug, title, instructionsMarkdown, position, environmentKey, required, notebookTemplate, testConfig, gradingRubric, availableFrom?, dueAt?, autoTestWeight, manualWeight, passingScore, minimumAutoScore?, minimumManualScore? }` | 新增/更新实训任务。 |
| `GET /v1/teacher/classes` | — | `TeacherClassList`（教学班级、学生、安排、Key 等）。 |
| `POST /v1/teacher/classes` | `{ name, timezone, workspaceType: "personal"\|"organization", organizationId: string\|null }` | 建班（个人或组织归属）；要求工作空间有效订阅。 |
| `POST /v1/teacher/offerings` | `{ classId, versionId, name, timezone }` | 为班级安排已发布版本。 |
| `PUT /v1/teacher/offerings/:offeringId/rules` | `{ lessonRules: [...], taskRules: [...] }` | 保存 offering 级开放/截止覆盖（≤500 条/类）。 |
| `GET /v1/teacher/grading` | — | `TeacherGradingList`（待批改/已批改提交）。 |
| `GET /v1/teacher/grading/:submissionId` | — | `TeacherSubmissionDetail`（快照、测试结果、量规、历史反馈）。 |
| `POST /v1/teacher/grading/:submissionId` | `{ rubric, manualScore, feedback?, decision: "passed"\|"needs_revision", reason? }` | 评分（`teacher_grade_submission`）。 |
| `GET /v1/teacher/registration-keys` | — | `TeacherRegistrationKeyList` |
| `POST /v1/teacher/registration-keys` | `{ classId, maxUses?, expiresAt? }`（Key 由服务端生成） | `CreateRegistrationKeyResult` |
| `POST /v1/teacher/registration-keys/:keyId/revoke` | — | 撤销 Key。 |

## 平台运维端（`role: "console"`，`handlers/admin.ts`, `organizations.ts`, `subscriptions.ts`）

Console 路由要求 `user_roles` 含 `console`；对应 RPC 内部还会校验 `private.is_active_admin()`。

| 方法 路径 | 入参 | 返回/说明 |
| --- | --- | --- |
| `GET /v1/admin/overview` | — | `AdminOverview`（用户/班级/课程/节点/审计摘要）。 |
| `GET /v1/admin/users` | Query `q?`（最长 80）、`role?`、`page?`、`pageSize?` | `AdminUserList`（含 `pagination`/`roleCounts`） |
| `POST /v1/admin/users` | `{ mode?: "unified"\|"open", username, displayName, email?, password, role: "student"\|"teacher"\|"admin", organizationId? }` | 创建账号（`CreateUserResult`）；`role=admin` 时需有效组织。 |
| `PATCH /v1/admin/users/:userId/status` | `{ status: "active"\|"disabled", reason }` | 启停账号；DB 撤销会话/释放席位，API 同步 Auth ban。 |
| `PATCH /v1/admin/users/:userId/roles` | `{ roles: Role[], reason }` | 覆盖设置角色（`server_set_user_roles`）。 |
| `POST /v1/admin/users/:userId/password-reset` | `{ reason }` | 生成临时密码并强制下次改密（`admin_mark_password_reset`）。 |
| `GET /v1/admin/classes` | Query `classId?`、`includeCreationTeachers?=true`、`page?`、`pageSize?` | `AdminClassList`（含 `pagination`） |
| `POST /v1/admin/classes` | `{ name, timezone, teacherId, workspaceType: "personal"\|"organization", organizationId? }` | 平台代建班级。 |
| `PUT /v1/admin/classes/:classId/memberships` | `{ role: "student"\|"teacher", userId, assign, reason }` | 分班/指定教师；`admin_set_class_member`/`admin_set_class_teacher`。 |
| `POST /v1/admin/accounts/csv/preview` | `{ csvText }`（≤2 MiB） | `CsvPreviewResult`（逐行校验）。 |
| `POST /v1/admin/accounts/csv/import` | `{ csvText }` | `CsvImportResult`（可能 `partial_import`/`has_errors`）。 |
| `GET /v1/admin/organizations` | Query `organizationId?`、`page?`、`pageSize?`、`requestPage?`、`requestPageSize?` | `AdminOrganizations`（组织、成员、管理员、申请；含分页元数据）。 |
| `POST /v1/admin/organizations` | `{ organizationId?, name, seatLimit?(\|null), billingContact?, reason }` | 新建/更新组织。 |
| `PUT /v1/admin/organizations/:organizationId/members` | `{ userId, assign, reason }` | 组织成员增删。 |
| `PUT /v1/admin/organizations/:organizationId/managers` | `{ userId, isManager, reason }` | 组织管理员设置。 |
| `POST /v1/admin/organizations/requests/:requestId/resolve` | `{ approve, note? }` | 审批增购/开票申请。 |
| `GET /v1/admin/courses` | Query `page?`、`pageSize?`、`reviewPage?`、`reviewPageSize?` | `AdminCourseList`（含分页元数据） |
| `GET /v1/admin/courses/versions/:versionId` | — | `AdminVersionDetail` |
| `POST /v1/admin/courses/versions/:versionId/review` | `{ action: "approve"\|"return", reason? }` | 审核课程版本；退回必须带原因。 |
| `PATCH /v1/admin/courses/:courseId/status` | `{ status: "published"\|"withdrawn", reason }` | 课程上下架。 |
| `PATCH /v1/admin/offerings/:offeringId/status` | `{ status: "active"\|"disabled", reason }` | 开课实例启停。 |
| `GET /v1/admin/runtime` | — | `AdminRuntime`（环境、节点、心跳、安全认证状态）。 |
| `POST /v1/admin/runtime/environments` | `{ environmentKey, displayName, category: "python_basic"\|"data_analysis", pythonVersion?, imageDigest?, dependencyLock? }` | 新增/更新受管环境。 |
| `PATCH /v1/admin/runtime/environments/:environmentKey/status` | `{ status: "active"\|"unverified"\|"retired", reason }` | 切换环境状态。 |
| `PUT /v1/admin/runtime/settings` | `{ key, value, reason }` | 更新已有 `runtime_settings`（如并发上限 ≤8）。 |
| `GET /v1/admin/settings` | — | `AdminSettings` |
| `GET /v1/admin/subscriptions` | Query `page?`、`pageSize?`、`orderPage?`、`orderPageSize?` | `AdminSubscriptions`（订阅/订单/组织汇总；含分页元数据）。 |
| `POST /v1/admin/subscriptions` | `{ userId? \| organizationId?, planCode, billingCycle: "monthly"\|"yearly"\|"manual", currentPeriodEnd?, reason }` | 人工授予/续期订阅。 |
| `PATCH /v1/admin/subscriptions/:subscriptionId` | `{ action: "cancel"\|"resume"\|"pause"\|"expire", reason }` | 订阅状态操作。 |
| `POST /v1/admin/orders/:orderId/confirm` | `{ reason }` | 人工确认订单已支付 → 授予订阅。 |
| `POST /v1/admin/orders/:orderId/cancel` | `{ reason }` | 取消订单。 |
