# Server Actions 清单

> Web Server Action 通过 `packages/api_client` 调 `apps/api` 的 HTTP 路由。下表的 RPC、Auth 和表操作描述 API 内部调用，不是 Web 直连。子站写入按角色校验；注册等公开操作例外。

## 注册、授权与组织入口

- `apps/site/app/actions/auth.ts`：`registerAction` → `/v1/auth/register`；`verifyEmailAction`、`resendConfirmationAction` 验证/重发；`loginAction`、`activateRoleAction`、`changePasswordAction`、`logoutAction` 统一会话。前后顺序见 [认证与会话](./auth-and-session.md)。
- `apps/teacher/app/actions/teaching.ts`：`createRegistrationKeyAction`、`revokeRegistrationKeyAction`；同目录 `subscriptions.ts` 的 `createOrderAction` 提交人工订单。
- `apps/admin/app/actions/organization.ts`：`createOrgRequestAction` 提交席位或开票申请，要求 `admin` 及目标组织管理员关系。
- `apps/console/app/actions/organizations.ts`：`saveOrganizationAction`、`setOrganizationMemberAction`、`setOrganizationManagerAction`、`grantOrgSubscriptionAction`、`resolveOrganizationRequestAction`。同目录 `subscriptions.ts` 的 `grantSubscriptionAction`、`updateSubscriptionAction`、`confirmOrderAction`、`cancelOrderAction` 处理订阅与订单。均走 `console` 专用 `/v1/admin/*`。

## 通用模式

- **入参**：`FormData`（表单）或直接参数。`useActionState` 绑定表单。
- **返回**：状态对象（`{ status, error, errorCode, ... }`），无抛出（`try/catch` 兜底 `error`/`failed`）。
- **副作用**：成功后 `revalidatePath(...)` 刷新 RSC 缓存。
- **错误映射**：`error.code === "55000"` → `unavailable`；`"23505"` → `pending`/`conflict`；其余 → `error`/`invalid`。

### 个人资料（主站 `apps/site`）

| Action | 入参 | 调用 | 返回 |
| --- | --- | --- | --- |
| `updateProfileAction(_state, formData)` | displayName, email(开放账户), avatar(file), removeAvatar | 主站 `createRequestApi().profile()` 校验登录 → `PATCH /v1/auth/profile`（multipart；头像写 Vercel Blob） | `{status: success\|error, message}`；成功 `revalidatePath("/profile")` |

> 个人中心页面统一在 site `/profile`，使用 `packages/app_shell` 的 `ProfileCenter`；子站 `/portal/profile` 等入口只重定向到主站，并用 `portal` 参数保留返回入口。学员授权卡与可进入应用列表显示在主站个人中心；教师订阅页保留在教师端 `/portal/settings`。

## apps/student

### `app/actions/auth.ts`

| Action                          | 入参               | 调用                                           | 返回 / 行为                                                                                                 |
| ------------------------------- | ------------------ | ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `loginAction(_state, formData)` | username, password | `signInWithPassword` → `rpc("get_my_profile")` | 角色集合不含 student → `wrongRole`；强制改密跳主站 `/auth/change-password`，否则 redirect `/` |
| `signOutAction()`               | —                  | `POST /v1/auth/logout` | 跳主站 `/auth/login`                                                                                           |

### `app/actions/change-password.ts`

| Action                                   | 入参                   | 调用                                                                                                                   | 返回                                                    |
| ---------------------------------------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `changePasswordAction(_state, formData)` | currentPassword, password, confirmation | `POST /v1/auth/password` → API：Auth REST `PUT /auth/v1/user`（校验当前密码）→ service 客户端清 `must_change_password` → 写 `audit_events` | `errorCode: current/mismatch/invalid/failed` + `message`（Supabase 原始错误）；成功时带 `portal` 跳对应子站，无 `portal` 回主站中转页 |

### `app/actions/lesson-check.ts`

| Action                                                               | 入参                            | 调用                                                                                                      | 返回                                                                                     |
| -------------------------------------------------------------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `requestCheckRunAction(offeringId, checkId, answers)`                | 编程题答案（questionId → 代码） | `requireStudent` → `POST /v1/student/lesson-check/run`（API → service `server_request_lesson_check_run`） | `{status:"queued", runId}` 或 `unavailable`/`error`                                      |
| `readCheckRunStatusAction(runId)`                                    | runId                           | `GET /v1/student/lesson-check/run/:runId`（RLS 仅本人）                                                   | `LessonCheckRunStatus`（queued/running/completed/timeout/resource_limit/system_failure） |
| `submitCheckAction(offeringId, checkId, lessonSlug, answers, runId)` | 全部答案 + 可选 runId           | `requireStudent` → `POST /v1/student/lesson-check` → `rpc("submit_lesson_check", {..., p_run_id})`        | `{result:{score,passed}}` 或 `error:failed/unavailable`；`revalidatePath` 课时页         |

### `app/actions/notebook.ts`

| Action                                                               | 入参                    | 调用                                              | 返回                                                                  |
| -------------------------------------------------------------------- | ----------------------- | ------------------------------------------------- | --------------------------------------------------------------------- |
| `saveNotebookAction(offeringId, taskId, document, expectedRevision)` | 直接参数（非 FormData） | `requireStudent` → `persistNotebook(...)`（见下） | `{status:"saved", revision}` 或 `conflict/unavailable/invalid/failed` |

> `persistNotebook`（`lib/notebook-server.ts`）：`rpc("get_task_content")` 取模板 + environment_key → `sanitizeNotebook`（按模板锁定的可编辑 cell）→ 查 `notebook_workspaces` 现有 revision；不存在则 INSERT（expectedRevision 必须为 0），存在则乐观锁 UPDATE（`eq("revision", expectedRevision)`）。`23505` → `conflict`。这是学生**唯一直接写表**的路径。

### `app/actions/run.ts`

| Action                               | 入参                                                          | 调用                                                                                                                                                   | 返回                                                                                                  |
| ------------------------------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `requestRunAction(_state, formData)` | offeringId, taskId, revision, document(JSON ≤10MB), cellIndex | `requireStudent` → `POST /v1/student/notebook/run`（API 内 `persistNotebook` → `isExecutionAvailable` → service 客户端 `server_request_notebook_run`） | `{status:"queued", runId, revision}` 或 `unavailable`（`55000`）/`error`                              |
| `readRunStatusAction(runId)`         | runId                                                         | `requireStudent` → `from("execution_runs").select("status, result").eq("id", runId).maybeSingle()`                                                     | `RunStatus` 联合类型（queued/running/completed/failed/timeout/resource_limit/system_failure/unknown） |

> 前端 `notebook-editor.tsx` 用 `setInterval(1200ms)` 轮询 `readRunStatusAction` 直到终态。

### `app/actions/submission.ts`

| Action                                   | 入参                                             | 调用                                                                                                                                                                      | 返回                                                                                       |
| ---------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `submitNotebookAction(_state, formData)` | offeringId, taskId, taskSlug, revision, document | `requireStudent` → `POST /v1/student/notebook/submit`（API 内查 pending → `persistNotebook` → `isExecutionAvailable` → service 客户端 `server_submit_notebook_snapshot`） | `{status:"queued"}` 或 `pending`（`23505`）/`unavailable`/`error`；`revalidatePath` 任务页 |

> 有 pending 提交时前端 `setInterval(3000ms)` 调 `router.refresh()` 直到状态变更。

## apps/teacher

### `app/actions/auth.ts`

- `loginAction` / `signOutAction` / `changePasswordAction`：与 student 同模式，role 校验为 `teacher`。`changePasswordAction` 走 `POST /v1/auth/password`（API 统一清 `must_change_password` + 写审计）。

### `app/actions/courses.ts`

| Action                                        | 入参                                                                                                                                                                                                                                            | RPC                                | revalidate                           |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------ |
| `createCourseAction(formData)`                | slug, title, summary                                                                                                                                                                                                                            | `teacher_create_course`            | `/courses`；redirect `/courses/{id}` |
| `saveCourseAction(_state, formData)`          | courseId, title, slug, summary, versionTitle, description                                                                                                                                                                                       | `teacher_save_course`              | `/courses/{id}`, `/courses`          |
| `createCourseVersionAction(_state, formData)` | courseId, title, description                                                                                                                                                                                                                    | `teacher_create_course_version`    | `/courses/{id}`                      |
| `saveCourseVersionAction(_state, formData)`   | versionId, title, description                                                                                                                                                                                                                   | `teacher_save_course_version`      | `/courses`                           |
| `saveLessonAction(_state, formData)`          | versionId, lessonId, slug, title, content, position, required, availableFrom                                                                                                                                                                    | `teacher_save_lesson`              | `/courses`                           |
| `saveLessonCheckAction(_state, formData)`     | versionId, lessonId, title, passingScore, questions(JSON)                                                                                                                                                                                       | `teacher_save_lesson_check`        | `/courses`                           |
| `saveTaskAction(_state, formData)`            | versionId, taskId, slug, title, instructions, position, environmentKey, autoTestWeight, manualWeight, passingScore, minimumAutoScore, minimumManualScore, required, availableFrom, dueAt, template(JSON), testConfig(JSON), gradingRubric(JSON) | `teacher_save_task`                | `/courses`                           |
| `submitCourseAction(_state, formData)`        | courseId                                                                                                                                                                                                                                        | `teacher_submit_course_for_review` | `/courses`, `/courses/{id}`          |

### `app/actions/teaching.ts`

| Action                                      | 入参                                                                                       | RPC                           | revalidate                  |
| ------------------------------------------- | ------------------------------------------------------------------------------------------ | ----------------------------- | --------------------------- |
| `createOfferingAction(_state, formData)`    | classId, versionId, name, timezone                                                         | `teacher_create_offering`     | `/classes`                  |
| `saveOfferingRulesAction(_state, formData)` | offeringId, lessonRules(JSON), taskRules(JSON)                                             | `teacher_save_offering_rules` | `/classes`                  |
| `gradeSubmissionAction(_state, formData)`   | submissionId, manualScore, feedback, decision(passed/needs_revision), reason, rubric(JSON) | `teacher_grade_submission`    | `/grading`, `/grading/{id}` |

## apps/console

> Console 通过 API 获取平台管理数据，不在 Web RSC 持有 service_role。

### `app/actions/auth.ts`

- `loginAction` / `signOutAction` / `changePasswordAction`：role 校验为 `console`；`loginAction` 走 `POST /v1/auth/login {app:"console"}`，API 校验 `profile.user_id === data.user.id` 与角色。`changePasswordAction` 走 `POST /v1/auth/password`。

### `app/actions/administration.ts`

| Action                                      | 入参                                  | 调用                                                                                                                       | revalidate    |
| ------------------------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------- |
| `previewAccountCsvAction(_state, formData)` | csvText                               | 解析 CSV（`csv-parse`）+ 查 `profiles` username 去重 → 返回校验后 rows                                                     | —             |
| `importAccountCsvAction(_state, formData)`  | csvText（添加新用户表格生成 CSV）                  | 逐行：`service.auth.admin.createUser`（随机密码）→ `rpc("admin_create_profile")`（失败回滚删 auth user）→ 收集 credentials | `/portal/users`, `/portal/classes`, `/portal` |
| `createClassAction(_state, formData)`       | name, timezone                        | `rpc("admin_create_class")`                                                                                                | `/portal/classes`                             |
| `setMembershipAction(_state, formData)`     | classId, userId, role, assign, reason | `rpc("admin_set_class_teacher" 或 "admin_set_class_member")`                                                               | `/portal/classes`                             |
| `setAccountStatusAction(_state, formData)`  | userId, status, reason                | `rpc("admin_set_user_status")` + `admin.auth.admin.updateUserById(userId, {ban_duration})`                                 | `/portal/users`, `/portal/classes`            |
| `resetPasswordAction(_state, formData)`     | userId, reason                        | `rpc("admin_mark_password_reset")` + `admin.auth.admin.updateUserById(userId, {password})`（随机密码）                     | `/portal/users`                               |
| `setUserRolesAction(_state, formData)`      | userId, roles[], reason               | `PATCH /v1/admin/users/:userId/roles`                                                                                      | `/portal/users`, `/portal/classes`            |

### `app/actions/courses.ts`

| Action                                      | 入参                                          | RPC                         | revalidate                         |
| ------------------------------------------- | --------------------------------------------- | --------------------------- | ---------------------------------- |
| `reviewCourseAction(_state, formData)`      | versionId, action(approve/return), reason     | `admin_review_course`       | `/courses`, `/courses/{versionId}` |
| `setCourseStatusAction(_state, formData)`   | courseId, status(published/withdrawn), reason | `admin_set_course_status`   | `/courses`, `/courses/{courseId}`  |
| `setOfferingStatusAction(_state, formData)` | offeringId, status(active/disabled), reason   | `admin_set_offering_status` | `/courses`                         |

### `app/actions/runtime.ts`

| Action                                         | 入参                                                                              | RPC                            | revalidate              |
| ---------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------ | ----------------------- |
| `saveEnvironmentAction(_state, formData)`      | environmentKey, displayName, category, pythonVersion, imageDigest, dependencyLock | `admin_upsert_environment`     | `/runtime`              |
| `setEnvironmentStatusAction(_state, formData)` | environmentKey, status(active/unverified/retired), reason                         | `admin_set_environment_status` | `/runtime`, `/settings` |
| `updateRuntimeSettingAction(_state, formData)` | settingKey, settingValue(JSON), reason                                            | `admin_update_runtime_setting` | `/runtime`              |

## RSC 经 API 读取（非 Action）

以下为 API handler 涉及的表：

- **student**：`class_course_offerings`（含 `classes`/`course_versions` join）、`lessons`、`learning_records`、`tasks`、`class_memberships`、`execution_runs`、`grade_feedback`、`test_runs`、`submission_snapshots`、`notebook_workspaces`、`lesson_checks`。
- **teacher**：`courses`、`course_versions`、`class_course_offerings`（join classes）、`class_memberships`/`class_teachers`、`learning_records`、`notebook_workspaces`、`submission_snapshots`、`test_runs`、`grade_feedback`、`profiles`。
- **console**（API 侧特权客户端）：`profiles`、`classes`、`class_memberships`/`class_teachers`、`course_versions`/`courses`/`course_editors`、`managed_environments`、`execution_nodes`、`runtime_settings`、`course_review_events`、`audit_events`（插审计）。

> 课程版本访问审计在 API 层处理，不是 RSC 直接写库。
