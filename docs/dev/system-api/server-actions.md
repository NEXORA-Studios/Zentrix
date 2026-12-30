# Server Actions

> 基线 HEAD `ff7bacf`（2026-12-30）。列出 `apps/{site,student,teacher,admin,console}/app/actions/*.ts` 中导出的 Server Action 及其调用路径。所有 action 都在服务端通过各应用 `lib/api.ts` 的 `createRequestApi()`/`createServerApi()` 携带 `zentrix.session` cookie 调用 `apps/api`；失败统一按 `ApiClientError` 映射为状态对象或 `redirect`。

## site（`@zentrix/app-site`）

| Action（`app/actions/auth.ts`） | 入参 | 调用 | 行为 |
| --- | --- | --- | --- |
| `loginAction(state, formData)` | `username, password, portal?, mode?` | `POST /v1/auth/login` | 写会话；`must_change_password`→`/auth/change-password`；无可用端→`/auth/roles`；按 portal 跳转 |
| `registerAction(formData)` | `mode, username, displayName, password, confirmation, registrationKey?` 或 `email?` | `POST /v1/auth/register` | 返回 `{status,message}`；邮箱确认流程写入后返回提示，不自动登录 |
| `verifyEmailAction(state, formData)` | `email, token` | `POST /v1/auth/verify-email` | 成功重定向 `/auth/login?mode=open&status=verified` |
| `resendConfirmationAction(state, formData)` | `email` | `POST /v1/auth/resend-confirmation` | 返回提示 |
| `activateRoleAction(formData)` | `role, confirmation?` | `POST /v1/roles/activate` | 成功跳转对应端（`portalUrl`），失败重定向回 `/auth/roles?error=` |
| `logoutAction()` | — | `POST /v1/auth/logout` | 清会话并跳转登录 |
| `changePasswordAction(state, formData)` | `password, currentPassword?` | `POST /v1/auth/password` | 校验两次输入一致；成功后按 `portal` 跳转；用于首次强制改密 |

`app/actions/profile.ts`：

| Action | 入参 | 调用 | 行为 |
| --- | --- | --- | --- |
| `updateProfileAction(state, formData)` | `displayName, email?, avatar?, removeAvatar?` | `PATCH /v1/auth/profile` | 成功后 `revalidatePath("/profile")`，返回状态 |

## student（`@zentrix/app-student`）

| Action（文件） | 入参 | 调用 | 行为 |
| --- | --- | --- | --- |
| `loginAction`（`auth.ts`） | 表单 `username, password` | `POST /v1/auth/login` | 写会话；需改密跳主站改密；错误返回 `LoginErrorCode` |
| `signOutAction`（`auth.ts`） | — | `POST /v1/auth/logout` | 清会话并跳转 |
| `registerStudentAction`（`auth.ts`） | `username, displayName, password, confirmation, registrationKey` | `POST /v1/auth/register`（unified） | 返回 `{status,message}` |
| `changePasswordAction`（`change-password.ts`） | `password, confirmation` | `POST /v1/auth/password` | 成功后跳转 `/portal` |
| `saveNotebookAction(offeringId, taskId, document, expectedRevision)`（`notebook.ts`） | 4 个参数（非 FormData） | `PUT /v1/student/notebook` | 返回 `SaveNotebookResult`（saved/conflict/failed 等），供编辑器 debounce 保存 |
| `requestRunAction(state, formData)`（`run.ts`） | `offeringId, taskId, revision, document(JSON), cellIndex?` | `POST /v1/student/notebook/run` | 返回 `RunRequestResult` |
| `readRunStatusAction(runId)`（`run.ts`） | `runId` | `GET /v1/student/notebook/run/:runId` | 轮询用；错误返回 `{status:"unknown"}` |
| `submitNotebookAction(state, formData)`（`submission.ts`） | `offeringId, taskId, taskSlug, revision, document(JSON)` | `POST /v1/student/notebook/submit` | 返回 `SubmitNotebookResult`；随后 `revalidatePath` 任务页 |
| `submitCheckAction(state, formData)`（`lesson-check.ts`） | `offeringId, checkId, answers(JSON), runId?, lessonSlug` | `POST /v1/student/lesson-check` | 返回 `CheckState` 并 `revalidatePath` 章节页 |
| `requestCheckRunAction(state, formData)`（`lesson-check.ts`） | `offeringId, checkId, answers(JSON)` | `POST /v1/student/lesson-check/run` | 返回 `LessonCheckRunRequestResult` |
| `readCheckRunStatusAction(runId)`（`lesson-check.ts`） | `runId` | `GET /v1/student/lesson-check/run/:runId` | 轮询检测运行状态 |
| `reloadNotebookAction(offeringId, taskSlug)`（`reload-notebook.ts`） | `offeringId, taskSlug` | `GET /v1/student/courses/:offeringId/tasks/:taskSlug` | 重新加载任务详情（清空本地状态用） |

## teacher（`@zentrix/app-teacher`）

| Action（文件） | 入参 | 调用 | 行为 |
| --- | --- | --- | --- |
| `loginAction` / `signOutAction` / `changePasswordAction` / `registerAction`（`auth.ts`） | 同 site 对应流程（`registerAction` 为 open 模式） | `/v1/auth/login`、`/v1/auth/logout`、`/v1/auth/password`、`/v1/auth/register` | 教师端登录/登出/改密/自助注册 |
| `createCourseAction(formData)`（`courses.ts`） | `slug, title, summary` | `POST /v1/teacher/courses` | 创建后跳转课程页 |
| `saveCourseAction`（`courses.ts`） | `courseId, slug, title, summary, versionTitle, description` | `PATCH /v1/teacher/courses/:courseId` | `TeacherActionState` |
| `createCourseVersionAction`（`courses.ts`） | `courseId, title, description` | `POST /v1/teacher/courses/:courseId/versions` | 新建版本 |
| `saveCourseVersionAction`（`courses.ts`） | `versionId, title, description` | `PATCH /v1/teacher/versions/:versionId` | 保存版本 |
| `saveLessonAction`（`courses.ts`） | `versionId, lessonId?, slug, title, content, position, required, availableFrom?` | `POST /v1/teacher/versions/:versionId/lessons` | 保存章节 |
| `saveLessonCheckAction`（`courses.ts`） | `versionId, lessonId, title, passingScore, questions(JSON)` | `POST /v1/teacher/versions/:versionId/lessons/:lessonId/check` | 保存检测 |
| `saveTaskAction`（`courses.ts`） | `versionId, taskId?, slug, title, instructions, position, required, environmentKey, template(JSON), testConfig(JSON), gradingRubric(JSON), availableFrom?, dueAt?, autoTestWeight, manualWeight, passingScore, minimumAutoScore?, minimumManualScore?` | `POST /v1/teacher/versions/:versionId/tasks` | 保存实训任务 |
| `submitCourseAction`（`courses.ts`） | `courseId` | `POST /v1/teacher/courses/:courseId/submit-review` | 送审 |
| `createTeacherClassAction`（`teaching.ts`） | `name, timezone, workspaceType, organizationId?` | `POST /v1/teacher/classes` | 建班 |
| `createOfferingAction`（`teaching.ts`） | `classId, versionId, name, timezone` | `POST /v1/teacher/offerings` | 安排课程 |
| `saveOfferingRulesAction`（`teaching.ts`） | `offeringId, lessonRules(JSON), taskRules(JSON)` | `PUT /v1/teacher/offerings/:offeringId/rules` | 保存开放/截止覆盖 |
| `gradeSubmissionAction`（`teaching.ts`） | `submissionId, rubric(JSON), manualScore, feedback, decision, reason?` | `POST /v1/teacher/grading/:submissionId` | 评分 |
| `createRegistrationKeyAction`（`teaching.ts`） | `classId, maxUses?, expiresAt?` | `POST /v1/teacher/registration-keys` | 返回生成/保存结果（`code` 等状态） |
| `revokeRegistrationKeyAction`（`teaching.ts`） | `keyId` | `POST /v1/teacher/registration-keys/:keyId/revoke` | 撤销 Key |
| `createOrderAction`（`subscriptions.ts`） | `planCode, billingCycle` | `POST /v1/subscriptions/orders` | 返回订单结果/状态 |

## admin（`@zentrix/app-admin`）

| Action（文件） | 入参 | 调用 | 行为 |
| --- | --- | --- | --- |
| `signOutAction`（`auth.ts`） | — | `POST /v1/auth/logout` | 清会话并跳转主站登录（`siteLoginUrl("admin")`）；登录页本身 302 到主站登录页 |
| `createOrgRequestAction`（`organization.ts`） | `kind, requestedSeatLimit?, invoiceTitle?, taxId?, contactEmail?, note?`（组织由当前 workspace 上下文确定） | `POST /v1/organization/workbench/requests` | 成功后 `revalidatePath("/portal")`；返回 `OrgRequestState` |

## console（`@zentrix/app-console`）

| Action（文件） | 入参 | 调用 | 行为 |
| --- | --- | --- | --- |
| `loginAction` / `signOutAction` / `changePasswordAction`（`auth.ts`） | `username, password` / 密码与确认 | `/v1/auth/login`、`/v1/auth/logout`、`/v1/auth/password` | 登录后 `must_change_password` 跳主站改密，否则 `/portal` |
| `previewAccountCsvAction`（`administration.ts`） | `csvText` | `POST /v1/admin/accounts/csv/preview` | 返回 `ImportState`（含逐行结果） |
| `importAccountCsvAction`（`administration.ts`） | `csvText` | `POST /v1/admin/accounts/csv/import` | 返回导入结果；`revalidatePath(/portal/users, /portal/classes)` |
| `createClassAction`（`administration.ts`） | `name, timezone, teacherId, workspaceType, organizationId?` | `POST /v1/admin/classes` | 成功后刷新 `/portal/classes` |
| `setMembershipAction`（`administration.ts`） | `classId, role, userId, assign, reason` | `PUT /v1/admin/classes/:classId/memberships` | 刷新班级页 |
| `setAccountStatusAction`（`administration.ts`） | `userId, status, reason` | `PATCH /v1/admin/users/:userId/status` | 刷新用户页 |
| `resetPasswordAction`（`administration.ts`） | `userId, reason` | `POST /v1/admin/users/:userId/password-reset` | 返回临时密码（`ResetPasswordState.temporaryPassword`） |
| `setUserRolesAction`（`administration.ts`） | `userId, roles, reason` | `PATCH /v1/admin/users/:userId/roles` | 刷新用户页 |
| `reviewCourseAction`（`courses.ts`） | `versionId, action, reason?` | `POST /v1/admin/courses/versions/:versionId/review` | 刷新课程页 |
| `setCourseStatusAction`（`courses.ts`） | `courseId, status, reason` | `PATCH /v1/admin/courses/:courseId/status` | 刷新课程列表/详情 |
| `setOfferingStatusAction`（`courses.ts`） | `offeringId, status, reason` | `PATCH /v1/admin/offerings/:offeringId/status` | 刷新课程页 |
| `saveOrganizationAction`（`organizations.ts`） | `organizationId?, name, seatLimit?, billingContact?, reason` | `POST /v1/admin/organizations` | 刷新组织/订阅页 |
| `setOrganizationMemberAction`（`organizations.ts`） | `organizationId, userId, assign, reason` | `PUT /v1/admin/organizations/:organizationId/members` | 刷新组织/订阅页 |
| `grantOrgSubscriptionAction`（`organizations.ts`） | `organizationId, planCode, billingCycle, currentPeriodEnd?, reason` | `POST /v1/admin/subscriptions` | 授权组织订阅 |
| `setOrganizationManagerAction`（`organizations.ts`） | `organizationId, userId, isManager, reason` | `PUT /v1/admin/organizations/:organizationId/managers` | 设置/取消组织管理员 |
| `resolveOrganizationRequestAction`（`organizations.ts`） | `requestId, approve, note?` | `POST /v1/admin/organizations/requests/:requestId/resolve` | 审批申请 |
| `saveEnvironmentAction`（`runtime.ts`） | `environmentKey, displayName, category, pythonVersion?, imageDigest?, dependencyLock?` | `POST /v1/admin/runtime/environments` | 刷新运行页 |
| `setEnvironmentStatusAction`（`runtime.ts`） | `environmentKey, status, reason` | `PATCH /v1/admin/runtime/environments/:environmentKey/status` | 刷新运行页 |
| `updateRuntimeSettingAction`（`runtime.ts`） | `settingKey, settingValue, reason` | `PUT /v1/admin/runtime/settings` | 刷新设置/运行页 |
| `grantSubscriptionAction`（`subscriptions.ts`） | `userId, planCode, billingCycle, currentPeriodEnd?, reason` | `POST /v1/admin/subscriptions` | 刷新订阅/用户页 |
| `updateSubscriptionAction`（`subscriptions.ts`） | `subscriptionId, action, reason` | `PATCH /v1/admin/subscriptions/:subscriptionId` | 刷新订阅页 |
| `confirmOrderAction`（`subscriptions.ts`） | `orderId, reason` | `POST /v1/admin/orders/:orderId/confirm` | 刷新订阅页 |
| `cancelOrderAction`（`subscriptions.ts`） | `orderId, reason` | `POST /v1/admin/orders/:orderId/cancel` | 刷新订阅页 |

> 说明：`apps/console/app/actions/organizations.ts`、`apps/site/app/actions/auth.ts` 等部分 action 内有表单字段归一化（如 `approve` 字符串转 boolean、JSON 字段 parse 在页面组件完成），上表列出的是其最终传给 API 的语义字段。
