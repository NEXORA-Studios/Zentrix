# RPC 目录

> 基线 HEAD `ff7bacf`（2026-12-30），迁移至 `20261228212511_scope_learning_writes_to_class_grant.sql`。同名函数以最后一次 `create or replace` 为准；已被 `DROP FUNCTION` 或新签名取代的旧重载不列入。

- 共 **74 个 `public.*` 函数** + **41 个 `private.*` 辅助函数**。除特别注明外均为 `plpgsql`，`set search_path = ''`。
- 自 `20261115130631` 起 `alter default privileges in schema public/private revoke execute on functions from public`；所有公开函数都显式 `REVOKE ALL` 后再 `GRANT EXECUTE`。
- **授权口径**：`authenticated` = 登录用户（数据库内仍做角色/资源/席位校验）；`service_role` = 仅 `apps/api` 与 `services/executor` 可调用；`内部` = 无外部授权，仅由其他函数/触发器调用。
- 错误码约定：`42501` 无权限、`22023` 入参非法、`55000` 业务前置条件不满足、`P0002` 不存在、`23505` 冲突/幂等、`P0409`（API 映射为 409）。

## 公开函数（按域）

### 身份、账号与角色

| 函数 | 返回 | 安全/授权 | 说明 |
| --- | --- | --- | --- |
| `get_my_profile()` | table(user_id, username, display_name, email, contact_email, avatar_url, account_mode, role, roles app_role[], status, must_change_password, created_at) | definer · authenticated | 返回当前用户资料；`roles` 汇总 `user_roles`，`account_mode` 按 `email is null → unified` 计算。 |
| `get_my_entitlement()` | table(plan_code, plan_name, status, billing_cycle, source, current_period_end, cancel_at_period_end, seat_limit, features, read_only, subscription_id) | definer · authenticated | 当前生效授权（含过期/取消→read_only 判定）；`20261224` 起覆盖过期/暂停与席位。 |
| `server_complete_registration(p_user_id, p_username, p_display_name, p_email, p_primary_role, p_key_code default null)` | jsonb | definer · service_role | 注册开户事务：建 profile/主角色、`role_activations`、校验并消耗注册 Key、占席/试用判定。失败回滚；API 负责删除外部 Auth 用户。 |
| `server_complete_pending_registration(p_user)` | void | invoker · service_role | 从 `pending_registrations` `DELETE ... RETURNING` 取走待开户记录并调用开户逻辑；无记录时不重复开户。 |
| `server_consume_registration_attempt(p_ip, p_limit default 5, p_window_seconds default 3600)` | boolean | definer · service_role | IP 滑动窗口限流（注册与重发各自使用独立键）。 |
| `server_preview_student_activation(p_user_id)` | jsonb | invoker · service_role | 学员激活预览：班级、工作空间类型、组织名、是否已是成员、是否暂停个人授权；返回用于确认绑定。 |
| `server_activate_role(p_user_id, p_role, p_confirmation default null)` | jsonb | definer · service_role | 激活待办的 `student`/`teacher` 角色；校验预览快照与班额/席位/组织入组；教师首次发放 7 天试用并返回到期时间。 |
| `server_record_password_change(p_user)` | void | invoker · service_role | 清除 `must_change_password` 并写审计。 |
| `server_update_profile(p_user, p_name, p_email, p_avatar, p_fields)` | void | invoker · service_role | 更新资料列（`p_fields` 指定更新范围），同时同步 `contact_email`（见迁移 `20261226020000`）。 |
| `server_set_user_roles(p_actor, p_user, p_roles app_role[], p_reason)` | void | invoker · service_role | 覆盖式设置 `user_roles` 并同步主角色，写审计；受最后一名 console 保护（API 层校验）。 |
| `admin_create_profile(p_user_id, p_username, p_display_name, p_role, p_organization_id default null, p_email default null)` | void | definer · authenticated（要求 console） | 管理员建号后的资料/角色初始化；`p_email` 为空为统一账户，非空为开放账户；可同时写入组织成员。 |
| `admin_mark_password_reset(p_user_id, p_reason)` | integer | definer · authenticated（console） | 标记 `must_change_password = true` 并撤销会话、写审计，返回受影响会话数。 |
| `admin_revoke_user_sessions(p_user_id)` | integer | definer · authenticated（console） | 删除 `auth.sessions` 撤销该用户全部会话。 |

### 教师：课程、版本与内容

| 函数 | 返回 | 安全/授权 | 说明 |
| --- | --- | --- | --- |
| `teacher_create_course(p_slug, p_title, p_summary default '')` | uuid | definer · authenticated | 创建草稿课程并登记编辑者。 |
| `teacher_save_course(p_course_id, p_title, p_slug, p_summary, p_version_title, p_description)` | void | definer · authenticated | 保存课程基础信息与草稿版本标题/描述。 |
| `teacher_create_course_version(p_course_id, p_title, p_description default '')` | uuid | definer · authenticated | 新建草稿版本（版本号递增）。 |
| `teacher_save_course_version(p_version_id, p_title, p_description)` | void | definer · authenticated | 保存草稿版本内容。 |
| `teacher_get_course_detail(p_course_id)` | jsonb | definer · authenticated | 课程与当前版本编辑数据。 |
| `teacher_list_course_versions(p_course_id)` | table(id, version_number, status, title, description, created_at, published_at) | definer · authenticated | 列出课程的全部版本（编辑者可见）。 |
| `teacher_get_course_version_detail(p_course_id, p_version_id)` | jsonb | definer · authenticated | 指定版本的章节/检测/任务详情（用于预览，`20261214173033`）。 |
| `teacher_list_assignable_versions()` | table(id, course_id, title, version_number, course_title) | definer · authenticated | 列出可被班级安排引用的已发布版本。 |
| `teacher_submit_course_for_review(p_course_id)` | void | definer · authenticated | 提交草稿版本送审，写 `course_review_events(submitted)`。 |
| `teacher_save_lesson(p_version_id, p_lesson_id, p_slug, p_title, p_content_markdown, p_position, p_required, p_available_from default null)` | uuid | definer · authenticated | 新增/更新草稿章节；`p_lesson_id` 为 null 时新建。 |
| `teacher_save_lesson_check(p_version_id, p_lesson_id, p_check_title, p_passing_score, p_questions)` | uuid | definer · authenticated | 保存章节检测及题目（含 python 题 `test_config`）。 |
| `teacher_save_task(p_version_id, p_task_id, p_slug, p_title, p_instructions_markdown, p_required, p_position, p_environment_key, p_notebook_template, p_test_config, p_grading_rubric, p_available_from, p_due_at, p_auto_test_weight, p_manual_weight, p_passing_score, p_minimum_auto_score default null, p_minimum_manual_score default null)` | uuid | definer · authenticated | 新增/更新实训任务（模板、测试配置、评分权重与量规）。 |

### 教师：班级、安排与批改

| 函数 | 返回 | 安全/授权 | 说明 |
| --- | --- | --- | --- |
| `teacher_create_class(p_name, p_timezone, p_workspace_type, p_organization_id)` | uuid | definer · authenticated | 建班并固定归属（个人或个人所在组织）；要求工作空间有效订阅（`20261228205933`）。 |
| `teacher_create_offering(p_class_id, p_version_id, p_name, p_timezone)` | uuid | definer · authenticated | 为班级安排一个已发布版本（开课实例）。 |
| `teacher_save_offering_rules(p_offering_id, p_lesson_rules, p_task_rules)` | void | definer · authenticated | 设置 offering 级开放覆盖、前置豁免、任务开放/截止覆盖。 |
| `teacher_create_registration_key(p_class_id, p_code, p_max_uses default 50, p_expires_at default null)` | uuid | definer · authenticated | 为班级生成注册 Key（归属/席位按班级工作空间计）。 |
| `teacher_list_registration_keys()` | table(id, class_id, class_name, code, max_uses, used_count, expires_at, revoked_at, created_at) | definer · authenticated | 列出本人可管理班级的 Key。 |
| `teacher_revoke_registration_key(p_key_id)` | void | definer · authenticated | 撤销 Key。 |
| `teacher_get_submission_task(p_submission_id)` | table(title, instructions_markdown, grading_rubric, auto_test_weight, manual_weight, passing_score) | definer · authenticated | 批改页面读取任务说明与量规（权限随提交可读性校验）。 |
| `teacher_grade_submission(p_submission_id, p_rubric, p_manual_score, p_feedback, p_decision, p_reason default null)` | table(feedback_id uuid, total_score numeric, final_decision feedback_decision) | definer · authenticated | 写入人工评分与反馈，按权重合成总分并决定 `passed`/`needs_revision`，写审计。 |

### 学员：读取、检测与提交

| 函数 | 返回 | 安全/授权 | 说明 |
| --- | --- | --- | --- |
| `get_offering_lesson_access(p_offering_id)` | table(lesson_id, slug, title, position_index, required, is_open, opens_at, prerequisites_remaining) | definer · authenticated | 章节开放状态（时间 + 前置 + offering 覆盖）。 |
| `get_offering_task_access(p_offering_id)` | table(task_id, slug, title, kind, required, position_index, is_open, opens_at, due_at) | definer · authenticated | 任务开放/截止状态。 |
| `get_lesson_content(p_offering_id, p_lesson_id)` | text | definer · authenticated | 在开放条件满足时返回章节 Markdown。 |
| `get_task_content(p_offering_id, p_task_id)` | table(instructions_markdown, notebook_template, environment_key) | definer · authenticated | 返回任务说明、模板与环境键。 |
| `submit_lesson_check(p_check_id, p_offering_id, p_answers, p_run_id default null)` | jsonb | definer · authenticated | 提交章节检测；含 python 题时校验 `p_run_id` 对应的运行结果与代码一致后合成得分并记录 attempt。 |
| `server_request_notebook_run(p_student_id, p_offering_id, p_task_id, p_idempotency_key, p_document, p_cell_index)` | uuid | definer · service_role | Notebook 一次性运行入队：校验成员/开放/环境/配额（含试用并发与每日 10 次）、幂等键，写 `execution_runs`。 |
| `server_request_lesson_check_run(p_student_id, p_offering_id, p_check_id, p_idempotency_key, p_answers)` | uuid | definer · service_role | 章节编程题运行入队：快照答案、校验每学员并发与试用配额，写 `lesson_check_runs`。 |
| `server_submit_notebook_snapshot(p_student_id, p_offering_id, p_task_id, p_idempotency_key, p_document_snapshot)` | uuid | definer · service_role | 提交 Notebook 快照：重校验成员/开放/环境/快照大小/节点认证，创建 `submission_snapshots` 与 `test_runs`；未评分提交可被覆盖（`20261219190000`）。 |

### 组织、订阅与订单

| 函数 | 返回 | 安全/授权 | 说明 |
| --- | --- | --- | --- |
| `organization_manager_create_request(p_organization_id, p_kind, p_requested_seat_limit, p_invoice_title, p_tax_id, p_contact_email, p_note default '')` | uuid | definer · authenticated | 组织管理员提交席位增购或开票申请（校验 `is_manager`）。 |
| `admin_resolve_organization_request(p_request_id, p_approve, p_note default null)` | void | definer · authenticated（console） | 审批申请：通过增购时重新校验收紧后的上限（`20261227163827`）；写审批与审计。开票仍人工处理。 |
| `server_save_organization(p_actor, p_id, p_name, p_seats, p_contact, p_reason)` | uuid | invoker · service_role | 新建/更新组织与席位上限，写审计（`p_id` 为空新建）。 |
| `admin_set_organization_member(p_org_id, p_user_id, p_assign, p_reason)` | void | definer · authenticated（console） | 添加/移除组织成员；移除触发班级分配撤销；写审计。 |
| `admin_set_organization_manager(p_org_id, p_user_id, p_is_manager, p_reason)` | void | definer · authenticated（console） | 设置组织管理员；写审计。 |
| `server_grant_subscription(p_actor, p_owner_type, p_owner, p_plan, p_cycle, p_end, p_reason, p_provider default null)` | uuid | invoker · service_role | 授予/续期订阅（账号或组织），写订阅成员与审计。 |
| `server_update_subscription(p_actor, p_id, p_action, p_reason)` | void | invoker · service_role | 订阅状态机：`cancel`（未到期则置 `cancel_at_period_end`）、`expire`、`pause`、`resume`；联动暂停同步与审计。 |
| `server_transition_payment_order(p_actor, p_id, p_status, p_reason, p_paid_at default null)` | void | invoker · service_role | 订单 `pending → paid/cancelled` 幂等转换；`paid` 时自动调用 `server_grant_subscription`；写审计。 |
| `server_sync_account_pause(p_user)` | void | invoker · service_role | 按用户名下组织授权/个人授权状态同步暂停与剩余时长（组织优先）。 |
| `server_sync_organization_pause(p_org_id)` | void | invoker · service_role | 同步组织订阅影响到的成员个人授权暂停状态。 |
| `server_effective_subscription(p_user)` | setof subscriptions | invoker · service_role | 计算用户当前生效订阅（含历史组织记录过滤与自然到期恢复）；被 API 权益与暂停逻辑使用。 |

### 执行器（全部 service_role）

| 函数 | 返回 | 说明 |
| --- | --- | --- |
| `executor_heartbeat_node(p_node_key, p_display_name, p_cpu_capacity, p_memory_capacity_mib, p_disk_capacity_mib)` | void | 节点容量心跳；不修改安全认证字段。 |
| `executor_attest_node(p_node_key, p_seccomp_profile_digest, p_checks jsonb)` | void | 记录节点安全认证（rootless、seccomp、网络/只读/挂载/资源隔离等），刷新 `last_security_check_at`；不满足则抛错。 |
| `executor_attest_hidden_pytest(p_node_key, p_runner_digest, p_evidence jsonb)` | void | 记录隐藏 pytest 隔离认证（`hidden_test_isolation_verified`、runner digest、验证时间）。 |
| `executor_claim_next_test(p_node_key)` | table(test_run_id, submission_id, attempt, student_id, offering_id, task_id, environment_key, document_snapshot, test_config, environment_category, environment_image_digest) | 领取自动测试作业；检查共享并发上限（`execution.concurrent_job_limit`）与测试 3 并发；对含隐藏 pytest 的任务要求节点具备隔离认证。 |
| `executor_finish_test(p_node_key, p_test_run_id, p_status, p_score, p_public_result)` | submission_status | 回报测试结果；平台故障按重试策略处理，决定提交状态。 |
| `executor_test_lease_active(p_node_key, p_test_run_id)` | boolean | 检查测试租约是否仍有效（撤销/超时后 worker 终止容器）。 |
| `executor_claim_next_run(p_node_key)` | table(run_id, student_id, offering_id, task_id, environment_key, document, cell_index, max_runtime_seconds, environment_image_digest) | 领取一次性 Notebook 运行；共享上限、每学员最多 2 个在途。 |
| `executor_finish_run(p_node_key, p_run_id, p_status, p_result)` | void | 回报运行结果（结果大小由表约束 ≤64 KiB 限制）。 |
| `executor_run_lease_active(p_node_key, p_run_id)` | boolean | 运行租约存活检查。 |
| `executor_claim_next_check(p_node_key)` | table(check_run_id, student_id, offering_id, check_id, environment_key, answers, questions jsonb, environment_image_digest) | 领取章节编程检测作业（25 分钟租约、计入测试配额）。 |
| `executor_finish_check(p_node_key, p_check_run_id, p_status, p_result)` | void | 回报各编程题得分（仅公开结果事实）。 |
| `executor_check_lease_active(p_node_key, p_check_run_id)` | boolean | 检测运行租约存活检查。 |

### 管理端：班级、课程治理、运行环境

| 函数 | 返回 | 安全/授权 | 说明 |
| --- | --- | --- | --- |
| `admin_create_class(p_name, p_timezone, p_teacher_id, p_workspace_type, p_organization_id)` | uuid | definer · authenticated（console） | 由平台代建班级并指定教师与工作空间归属。 |
| `admin_set_class_member(p_class_id, p_student_id, p_assign, p_reason)` | void | definer · authenticated（console） | 分班/移班；按工作空间订阅校验席位，写审计。 |
| `admin_set_class_teacher(p_class_id, p_teacher_id, p_assign, p_reason)` | void | definer · authenticated（console） | 指定/移除班级教师；校验工作空间成员关系与有效订阅，写审计。 |
| `admin_review_course(p_version_id, p_action, p_reason default null)` | void | definer · authenticated（console） | 课程审核 `approved` / `returned`，写 `course_review_events` 与课程状态。 |
| `admin_set_course_status(p_course_id, p_status, p_reason)` | void | definer · authenticated（console） | 课程上下架/状态变更。 |
| `admin_set_offering_status(p_offering_id, p_status, p_reason)` | void | definer · authenticated（console） | 开课实例状态（结束/停用等）。 |
| `admin_set_user_status(p_user_id, p_status, p_reason)` | integer | definer · authenticated（console） | 启用/停用账号：删除 Auth 会话；停用时释放席位、同步暂停；保护最后一名 console；写审计，返回撤销会话数。 |
| `admin_upsert_environment(p_environment_key, p_display_name, p_category, p_python_version, p_image_digest, p_dependency_lock)` | void | definer · authenticated（console） | 新增/更新受管运行环境（初始 `unverified`）。 |
| `admin_set_environment_status(p_environment_key, p_status, p_reason)` | void | definer · authenticated（console） | 环境状态 `unverified`/`active`/`retired`，校验镜像摘要格式，写审计。 |
| `admin_update_runtime_setting(p_setting_key, p_setting_value, p_reason)` | void | definer · authenticated（console） | 更新 `runtime_settings`，写审计；`execution.concurrent_job_limit` 上限为 8。 |

## 私有辅助函数（`private.*`，均无外部 EXECUTE，除个别明确授予）

| 函数 | 返回 | 用途 |
| --- | --- | --- |
| `has_live_auth_session()` | boolean | 校验 `auth.uid()` 存在且有有效的 `auth.sessions` 行（`has_role` 等的基础，`authenticated` 也有 execute）。 |
| `is_active_admin()` | boolean | 当前用户是 active `console` 且未处于改密强制态（`20261225120100`）。 |
| `is_active_teacher()` | boolean | active 且具备 `teacher` 角色。 |
| `is_active_user()` | boolean | active 用户。 |
| `has_role(p_user_id, p_role)` | boolean | 判断 `user_roles`。 |
| `has_class_role(p_class_id, p_role)` | boolean | 班级维度角色；校验 active、非强制改密、组织成员关系、个人归属等（`20261228205933`）。 |
| `can_access_class(p_class_id)` / `can_access_offering(p_offering_id)` / `can_access_course_version(p_version_id)` | boolean | RLS 用访问判定（console、班级成员、教师、课程编辑者等）。 |
| `can_edit_course(p_course_id)` / `can_edit_draft_version(p_version_id)` | boolean | 课程/草稿版本编辑权限。 |
| `can_run_offering(p_offering_id)` | boolean | 开放条件 + 有效授权下的学习写入资格。 |
| `can_submit_task(p_offering_id, p_task_id)` | boolean | 任务开放与可提交判断。 |
| `can_read_submission(p_submission_id)` | boolean | 提交可读（本人/班级教师/console）。 |
| `is_lesson_open(p_offering_id, p_lesson_id)` / `is_lesson_open_for(p_student_id, p_offering_id, p_lesson_id)` | boolean | 章节开放（时间、前置、覆盖；带学员版本考虑其已通过检测）。 |
| `is_task_open(p_offering_id, p_task_id)` | boolean | 任务开放/截止。 |
| `student_can_write_offering(p_offering)` | boolean | `20261228` 的 restrictive 策略核心：学习写入必须绑定有效班级授权。 |
| `student_class_grant(p_class, p_student)` / `student_offering_write_grant(p_offering, p_student)` | table(subscription_id, is_trial) | 解析学员所在班级/安排的授权来源（个人/组织/试用）。 |
| `check_trial_run_budget(p_student, p_grant)` | void | 试用配额校验：并发 1、每 24 小时 10 次（`server_request_*` 调用）。 |
| `user_is_trial(p_user_id)` | boolean | 当前是否处于有效试用。 |
| `job_limit()` / `running_job_count()` | integer | 共享并发上限（默认 8）与在途任务总数（测试 + 运行 + 检测）。 |
| `task_requires_hidden_isolation(p_test_config)` | boolean | 任务是否含隐藏 pytest 用例（决定是否需要隔离认证）。 |
| `lesson_check_environment_key(p_version_id)` | text | 章节检测运行环境解析（取课程版本首个 Notebook 任务环境，否则最新 active 环境）。 |
| `account_class_seat_users(p_owner)` | table(user_id) | 计算账号工作空间席位覆盖的账号（教师/管理员本人 + 其班级有效学员）。 |
| `organization_class_member(p_org, p_user)` | boolean | 组织有效成员判定。 |
| `class_admission(p_class, p_student, p_mode)` | uuid | 学员入班准入与席位/授权检查。 |
| `create_workspace_class(p_name, p_timezone, p_teacher_id, p_workspace_type, p_organization_id)` | uuid | 建班公共实现（`teacher_create_class` / `admin_create_class` 使用）。 |
| `teacher_require_class_write(p_class_id)` | void | 教师班级写权限 + 工作空间有效订阅校验；`20261228205933` 引入。 |
| `lock_workspace_lifecycle()` | void | 获取 console 角色/席位生命周期 advisory 锁，串行化敏感变更。 |
| `release_user_seats(p_user_id)` | integer | 停用账号时释放其席位/组织成员/班级分配，并同步个人暂停。 |
| `lock_registration_key(p_code)` | registration_keys | 锁定 Key 行以校验容量。 |
| `check_organization_seat_purchase(p_org_id, p_target)` | void | 组织增购审批时复核新的上限。 |
| `sync_primary_user_role()` | trigger | `profiles.role` 变化时补写 `user_roles`。 |
| `clear_org_manager_on_remove()` | trigger | 成员移除时清除 `is_manager`。 |
| `revoke_organization_class_assignments()` | trigger | 成员离开组织时撤销组织班级的成员/教师分配。 |
| `reset_membership_source()` | trigger | 成员恢复时重置 `join_source`。 |
| `guard_class_workspace()` | trigger | 禁止修改班级工作空间归属。 |
| `audit_payment_order_creation()` | trigger | 订单创建写审计。 |

> 维护约定：任何新增/修改函数的迁移必须同步更新本文件；同时在 [`api-surface.md`](./api-surface.md) 登记调用它的 API 路由（若通过 API 暴露）。
