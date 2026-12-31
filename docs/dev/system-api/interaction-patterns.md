# 端到端交互流程

> 基线 HEAD `ff7bacf`（2026-12-30）。按「页面 → Server Action → API → RPC/表 → 状态变化」描述当前实现的主要流程；细节参数见 [`api-surface.md`](./api-surface.md) 与 [`server-actions.md`](./server-actions.md)。

## 1. 登录、注册与角色激活

### 登录

1. 主站 `/auth/login`（`POST` 表单 → `site/app/actions/auth.ts#loginAction`）→ `POST /v1/auth/login`。
2. API 根据 `mode`（unified 用户名 / open 邮箱）调用 Supabase Auth `signInWithPassword`；成功后 `get_my_profile()` 校验 `status='active'`；若指定 `app` 还需 `user_roles` 含对应角色。
3. 响应 `{session, profile}`；Web 写 httpOnly `zentrix.session` cookie。`must_change_password=true` 时跳 `/auth/change-password`；否则按可用角色跳转 `/workspace/<workspace>/...` 或 `/auth/roles`。
4. 工作台入口路径为 `/workspace/<segment>/...`；旧 `/portal` 与 `/workspace/:workspace/portal/*` 已 404，旧 `?workspace=` 书签不再兼容。

### 统一账户注册（学员使用 Key）

1. 主站 `/auth/register?mode=unified` 提交通用字段 + `registrationKey`。
2. `POST /v1/auth/register`：IP 限流（5/小时）→ service_role 创建 Auth 用户（`<username>@app.zentrix`，`email_confirm=true`）→ 调 `server_complete_registration` 校验 Key、名额、席位并写 `profiles`、`user_roles`、`role_activations(student)`、消耗 `registration_keys.used_count`。数据库失败则删除新建 Auth 用户。
3. 返回 `active`；学员登录后在 `/auth/roles` 查看 `GET /v1/roles/me` 的入班/组织预览（`server_preview_student_activation`），点击确认 → `activateRoleAction` → `POST /v1/roles/activate` → `server_activate_role`（校验 `confirmation` 绑定，入班并处理组织入组/个人授权暂停）。成功后跳学员端。

### 开放账户注册（教师自助）

1. `/auth/register?mode=open` 提交邮箱、用户名等。
2. `POST /v1/auth/register` 用 anon `auth.signUp`。项目要求邮箱确认时：资料写入 `pending_registrations`，返回 `verification_sent`；否则直接 `server_complete_registration` 并返回 `active`。
3. 用户填 8 位验证码 → `/auth/verify-email` → `POST /v1/auth/verify-email` → `auth.verifyOtp(type:"signup")` → `server_complete_pending_registration(user_id)` 完成开户。重发走 `/auth/resend-confirmation`（`resend:<ip>` 5 次/小时）。
4. 首次登录激活 `teacher`：`POST /v1/roles/activate` → `server_activate_role`，符合条件时发放 7 天标准试用（写 `trial_grants` 与 `subscriptions(source='trial')`），并跳教师端。

## 2. 学员学习：课程、章节检测与资料

1. 学员端 `/workspace/<workspace>` 首页通过 RSC 调 `GET /v1/student/overview`；课程列表 `GET /v1/student/courses`；班级 `GET /v1/student/classes`。
2. 进入课程 `GET /v1/student/courses/:offeringId` 得章节/任务大纲（含开放状态）。
3. 章节页 `GET /v1/student/courses/:offeringId/lessons/:lessonSlug`：
   - 用用户客户端读章节内容，用 service_role 列出 `course-content` 中 `course/<version>/lesson/<lesson>/` 并生成 60 秒签名 URL 作为 `files`；
   - 记录 `learning_records.last_accessed_at`（可写时）。
4. 客观题检测：页面表单 → `submitCheckAction` → `POST /v1/student/lesson-check` → `submit_lesson_check`（写 `lesson_check_attempts`，计算 `passed`，已通过后不撤销）。
5. python 题检测：页面先 `requestCheckRunAction` → `POST /v1/student/lesson-check/run` → `server_request_lesson_check_run` 入队 `lesson_check_runs`；前端轮询 `readCheckRunStatusAction`（页面轮询间隔以组件为准）；执行器完成后页面用 `submitCheckAction` 带 `runId` 调 `submit_lesson_check` 校验代码与运行结果一致后计分。
6. 无权限/未开放时返回 `unavailable`/`not_found`，前端展示锁定原因。

## 3. Notebook 运行与提交

1. 任务页 `GET /v1/student/courses/:offeringId/tasks/:taskSlug`（`StudentTaskDetail`：模板、草稿、最近提交、反馈、当前运行）。
2. 编辑器改动触发防抖 800ms 的 `saveNotebookAction` → `PUT /v1/student/notebook`（乐观锁 `expectedRevision`，`notebook_workspaces` revision +1）。冲突返回 conflict，页面提示重新加载（`reloadNotebookAction`）。
3. 点击“运行代码单元” → `requestRunAction` → `POST /v1/student/notebook/run`：
   - API 先 `persistNotebook` 保存草稿，再调 `server_request_notebook_run`（service_role）入队 `execution_runs`（校验成员、任务开放、环境 active、节点可用、试用配额与每学员 2 个在途）。
   - 返回 `{status:"queued", runId}`；前端轮询 `readRunStatusAction`（1.4 秒间隔）直到终态；执行器经 `executor_claim_next_run`/`executor_finish_run` 写回受限输出（≤30k 字符、≤100 cell）。
4. 提交：`submitNotebookAction` → `POST /v1/student/notebook/submit`：
   - 先检查该任务是否已有 `queued/running` 提交（有则返回 `pending`），再保存草稿，判断执行环境/节点是否可用（不可用返回 `unavailable`）；
   - 调 `server_submit_notebook_snapshot` 创建 `submission_snapshots` + `test_runs`（未评分提交可覆盖，见 `20261219190000`）。
5. 自动测试：执行器 `executor_claim_next_test` 领取（共享并发上限与测试 3 并发、节点安全认证、隐藏 pytest 条件门禁）→ 沙箱运行 runner → `executor_finish_test` 写 `test_runs` 并更新提交状态。期间 `submitNotebook` 页面每 3 秒 `router.refresh()` 轮询结果。
6. 教师批改：教师端 `/workspace/<workspace>/grading` → `GET /v1/teacher/grading`；详情 `GET /v1/teacher/grading/:submissionId` 显示快照、公开测试结果与量规；评分 `gradeSubmissionAction` → `teacher_grade_submission` 写 `grade_feedback`，按权重合成总分并决定 `passed`/`needs_revision`。学员在任务页看到反馈，可修改草稿重新提交。

## 4. 教师课程编辑、送审与发布

1. 教师账号级 `/courses` → `GET /v1/teacher/courses`；新建/编辑课程用 `createCourseAction`/`saveCourseAction`。
2. 版本内维护章节（`saveLessonAction`）、检测（`saveLessonCheckAction`）、实训任务（`saveTaskAction`：模板、`testConfig`、评分量规与权重、环境键）。
3. `submitCourseAction` → `POST /v1/teacher/courses/:courseId/submit-review` → `teacher_submit_course_for_review`：把草稿版本转 `in_review` 并写 `course_review_events(submitted)`。
4. Console `/workspace/console/courses` → `GET /v1/admin/courses`、`GET /v1/admin/courses/versions/:versionId`；审核 `reviewCourseAction` → `admin_review_course(approved/returned)` 写 `course_review_events` 并推进状态；`PATCH course status` 可上下架课程，`PATCH offering status` 启停开课。
5. 教师只能安排已发布版本（`teacher_list_assignable_versions` / `teacher_create_offering`）。

## 5. 班级与开课

1. 教师端 `/workspace/<workspace>/classes`：
   - 建班 `POST /v1/teacher/classes`（个人或个人所在组织；要求工作空间有效订阅）→ `teacher_create_class`；班级的 `workspace_type`/归属列由触发器固定，后续修改被拒。
   - 选版本开课 `POST /v1/teacher/offerings` → `teacher_create_offering`。
   - 设置开放规则 `PUT /v1/teacher/offerings/:offeringId/rules` → `teacher_save_offering_rules`（章节开放覆盖/前置豁免、任务开放/截止覆盖）。
   - 生成注册 Key `POST /v1/teacher/registration-keys` → `teacher_create_registration_key`；Key 归属班级所在工作空间；可撤销。
2. 学员通过 Key 注册并入班（见 §1），或在组织工作空间内由 Key 自动加入组织（`organization_members.join_source='key'`，已有成员不重复占席）。
3. Console 可代建班、分班/指定教师：`POST /v1/admin/classes`、`PUT /v1/admin/classes/:classId/memberships` → `admin_create_class` / `admin_set_class_member` / `admin_set_class_teacher`（校验工作空间订阅与组织成员关系）。
4. 组织成员退出/被移除时触发器撤销其在组织班级的成员/教师关系；班内历史提交与成绩保留。

## 6. 组织工作台（席位、增购、开票）

1. 组织管理员（`admin` 角色且 `is_manager`）进入 `/workspace/<org-uuid>`：
   - RSC 调 `GET /v1/workspace/<uuid>/organization/workbench?memberQuery=&memberPage=` → `OrganizationWorkbench`（组织信息、席位/订阅到期、成员分页、申请记录）。
   - 提交增购/开票申请：`createOrgRequestAction` → `POST /v1/workspace/<uuid>/organization/workbench/requests` → `organization_manager_create_request`（校验当前 workspace 与 organizationId 一致及管理员关系）。
2. Console `/workspace/console/organizations` 或 `/workspace/console/subscriptions`：
   - `GET /v1/admin/organizations` 查看组织/成员/申请；
   - `PUT .../members` → `admin_set_organization_member`（移除释放席位并撤销组织班级分配）；
   - `PUT .../managers` → `admin_set_organization_manager`；
   - `POST .../requests/:id/resolve` → `admin_resolve_organization_request`：`seat_purchase` 通过时按最新已用席位复核并更新 `organizations.seat_limit`；开票仅为审批记录，人工开票。
3. 席位口径：账号按账号计 1 席，组织内一个账号兼任多个角色仍 1 席；席位上限与合同、已用账号、增购审批统一由 RPC 校验并写入审计。

## 7. 订阅、订单与到期只读

1. 公开套餐：主站 `/pricing` 展示官网静态套餐（标准 ¥49/月·¥490/年 8 席；专业 ¥99/月·¥990/年 16 席；组织按合同）；`GET /v1/subscriptions/plans` 提供公开 `plans` 行（价格字段以分为单位）。
2. 教师端（或主站个人中心）下单：`createOrderAction` → `POST /v1/subscriptions/orders` → 写 `payment_orders(pending)`；`payment_orders` 插入触发器写审计。
3. 人工确认（默认 manual provider）：Console `/workspace/console/subscriptions` → `confirmOrderAction` → `POST /v1/admin/orders/:orderId/confirm` → `server_transition_payment_order(paid)` → `server_grant_subscription`（按周期计算账期，月末截断规则见 `20261227181754`）→ 订阅 `active`，账号变为可写。取消同理写 `cancelled`。
4. Provider 回调：`POST /v1/payments/webhook/:provider`，按 `provider.verifyWebhook` 验签后解析 `externalOrderId/status/paidAt`，再走同一幂等转移函数；当前默认仅 manual 流程，爱发电等外部 Provider 仍在等待审核/接入（见 PRD）。
5. 到期与暂停：
   - 订阅到期/终止/移组时，`server_sync_account_pause` / `server_effective_subscription` 计算生效授权；个人授权与组织授权并存时组织优先，个人剩余时长记录为 `paused_remaining_days`/`paused_duration`/`org_pause_until`，无有效组织授权时恢复。
   - API `loadEntitlement`/`get_my_entitlement` 决定 `read_only`；到期后账户只读（可查看，不可新建/提交/运行等写操作），`is_active_user` 与工作空间写策略（`student_can_write_offering` / `teacher_require_class_write`）在数据库侧再次强制。
   - Console 可对订阅执行 `pause / resume / cancel / expire`（`PATCH /v1/admin/subscriptions/:id` → `server_update_subscription`），每次写审计。
6. 试用配额：`trial` 订阅并发 1、每日 10 次运行（`private.check_trial_run_budget`，统计 `execution_runs` + `lesson_check_runs` 24 小时内记录）与单次 15 秒限制由入队 RPC 与本地 runtime limits 协同执行（以迁移与 `apps/api/src/runtime-limits.ts` 为准）。

## 8. Console 账号、运行环境与执行节点

1. 账号：`GET/POST /v1/admin/users`、`PATCH /v1/admin/users/:id/status`、`PATCH /v1/admin/users/:id/roles`、`POST /v1/admin/users/:id/password-reset`；CSV 预览/导入走 `POST /v1/admin/accounts/csv/{preview,import}`（2 MiB 上限）。启停账号由 `admin_set_user_status` 完成会话撤销、席位释放、Auth ban 同步（API 调 GoTrue Admin API）。
2. 运行环境：`GET /v1/admin/runtime` 查看环境与节点；新增/编辑环境 `POST /v1/admin/runtime/environments` → `admin_upsert_environment`（初始 `unverified`），`PATCH .../status` → `admin_set_environment_status`（`active` 才可被任务使用）。
3. 运行设置：`PUT /v1/admin/runtime/settings` → `admin_update_runtime_setting`（如 `execution.concurrent_job_limit` 上限 8）。
4. 执行节点状态（`execution_nodes`）由执行器心跳与 `executor_attest_node`/`executor_attest_hidden_pytest` 更新；Console 只读展示，不改写安全认证字段。安全认证过期（>24h）或无健康节点时，学员提交/运行返回 `unavailable`。
5. 审计：Console `GET /v1/admin/overview` / `GET /v1/admin/settings` 可读 `audit_events`（RLS 仅 `is_active_admin()`）。

## 9. 停用、移除与只读

- Console 停用账号：`PATCH /v1/admin/users/:id/status` → `admin_set_user_status`：删 `auth.sessions`（并 ban Auth 用户）；停用触发 `release_user_seats`（释放订阅成员、组织成员、班级成员关系并同步个人暂停）；最后一名 active console 不可被停用；写审计。
- 重新启用不会自动重新加入原外部组织/班级，需重新分配；个人订阅成员关系按仍有有效期的个人订阅恢复。
- 组织成员被移除：`admin_set_organization_member(assign=false)` 或 `removed_at` 更新触发 `organization_members_revoke_class_assignments`，撤销该组织班级中的成员/教师关系；历史学习成果仍按原策略可读。
