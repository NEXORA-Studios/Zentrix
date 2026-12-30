# 数据库结构

> 基线 HEAD `ff7bacf`（2026-12-30），迁移 48 个（`20261115071047` → `20261228212511`）。本文按最终状态整理，同名函数/表以最后一次迁移为准。

- **41 张 `public.*` 表**，全部启用 RLS（`auto_expose_new_tables = false`，表权限逐表、逐列显式 `GRANT`）。
- **14 个枚举**（`app_role` 后续追加 `console`）与 **45 条策略**（33 条业务表 + 12 条 `storage.objects`，见 [`storage.md`](./storage.md)）。
- 辅助函数集中在 `private` schema（权限判定、准入查询、座位/暂停同步等，不通过 API 暴露）；业务 RPC 与特权写入在 `public`，详见 [`rpc-catalog.md`](./rpc-catalog.md)。
- 示例数据：`supabase/seed.sql`（由 `pnpm setup:seed` 应用，依赖已存在的 active `console` 账号），写入固定 UUID 的 Python 入门课程（2 章节、2 检测、1 个 Notebook 实训、公开/隐藏测试与评分量规），并上传 `course-content` 的 `temperature-samples.csv`。

## 枚举

| 类型 | 取值 |
| --- | --- |
| `app_role` | `student`, `teacher`, `admin`, `console`（`console` 由 `20261225120000` 追加） |
| `account_status` | `active`, `disabled` |
| `course_status` | `draft`, `in_review`, `published`, `withdrawn` |
| `version_status` | `draft`, `in_review`, `published`, `withdrawn` |
| `offering_status` | `active`, `completed`, `disabled` |
| `task_kind` | `notebook`, `project` |
| `submission_status` | `queued`, `running`, `completed`, `system_failure` |
| `test_status` | `queued`, `running`, `passed`, `failed`, `timeout`, `resource_limit`, `system_failure` |
| `feedback_decision` | `needs_revision`, `passed` |
| `run_status` | `queued`, `running`, `completed`, `failed`, `timeout`, `resource_limit`, `system_failure` |
| `subscription_status` | `trial`, `active`, `paused`, `expired`, `cancelled` |
| `subscription_owner_type` | `account`, `organization` |
| `billing_cycle` | `monthly`, `yearly`, `manual` |
| `payment_order_status` | `pending`, `paid`, `cancelled` |

## 表结构一览

### 账号与角色

| 表 | 列与约束要点 |
| --- | --- |
| `profiles` | `user_id` PK→`auth.users(id)`；`username` 唯一且小写校验 `^[a-z0-9._-]{3,40}$`；`display_name` 1–80；`role app_role`（主角色）；`status`；`must_change_password` 默认 true；`email`（可空，唯一索引 `lower(email)` where not null）；`role_activated` 默认 true；`avatar_url`（≤2048）；`contact_email`；时间戳。**`account_mode` 不是列**：`get_my_profile()` 以 `email is null ? unified : open` 计算。批量追加见 `20261221`、`20261226`。 |
| `user_roles` | PK `(user_id, role)`→`profiles`；`granted_at`、`granted_by`。触发器 `profiles_sync_primary_user_role` 在 `profiles.role` 变更时同步。 |
| `role_activations` | PK `(user_id, role)`，仅允许 `student`/`teacher`；`key_code`、`class_id`、`activated_at`、`created_at`。待激活角色来源。 |
| `pending_registrations` | `user_id` PK→`auth.users(id)`；`username`（唯一索引，`20261226`）、`display_name`、`email`、`primary_role`（student/teacher）、`key_code`、`created_at`。邮箱确认前暂存。 |
| `trial_grants` | `email` 唯一；`user_id` 唯一；`started_at`、`expires_at`。保证每邮箱仅一次教师试用。 |
| `registration_keys` | `class_id`、`created_by`、`code` 唯一（`^[A-Z0-9]{6,16}$`）、`max_uses`（1–500，默认 50）、`used_count`、`expires_at`、`revoked_at`。 |
| `registration_rate_limits` | `ip` PK、`window_started_at`、`attempts`。供 `server_consume_registration_attempt` 限流。 |
| `audit_events` | `id bigint identity`；`actor_id`、`action`、`object_type`、`object_id`、`result`、`reason`、`details`、`created_at`。仅 service_role 写入，console 可读。 |

### 课程、班级与教学

| 表 | 列与约束要点 |
| --- | --- |
| `classes` | `id`、`name`（1–120）、`timezone`、`status`（`active`/`completed`/`disabled`）、`ended_at`；`workspace_type`（`legacy`/`personal`/`organization`，默认 legacy）、`personal_owner_id`、`organization_id` 及三态 CHECK（`20261227184111`）。归属由触发器 `classes_workspace_fixed` 固定，更新归属列会被拒。 |
| `class_memberships` | `class_id`、`student_id`、`assigned_at`、`removed_at`；唯一 `(class_id, student_id)`。移除保留历史记录。 |
| `class_teachers` | PK `(class_id, teacher_id)`、`assigned_at`。 |
| `courses` | `slug` 唯一；`title`、`summary`、`status`、`owner_id`。 |
| `course_editors` | PK `(course_id, teacher_id)`、`is_owner`、`assigned_at`。 |
| `course_versions` | `course_id`、`version_number`、`status`、`title`、`description`、`created_by`、`published_at`；唯一 `(course_id, version_number)` 与 `(id, course_id)`；publish 与 published_at 联动。 |
| `class_course_offerings` | `class_id`、`course_version_id`、`name`、`timezone`、`status`、`started_at`、`ended_at`。同一课程版本可在多个班级分别开设，学习数据挂在 offering 上。 |
| `lessons` | `course_version_id`、`slug`、`title`、`content_markdown`、`position`、`required`、`available_from`；唯一 `(course_version_id, slug)` 与 `(course_version_id, position)`。 |
| `lesson_prerequisites` | PK `(lesson_id, prerequisite_lesson_id)`，禁止自引用。 |
| `offering_lesson_rules` | PK `(offering_id, lesson_id)`；`open_at_override`、`prerequisites_waived`、`updated_at`。 |
| `lesson_checks` | `lesson_id` 唯一、`title`、`passing_score`（0–100，默认 100）。 |
| `assessment_questions` | `check_id`、`kind`（`single_choice`/`multiple_choice`/`boolean`/`python`）、`prompt_markdown`、`options`、`points`、`position`、`correct_answer`、`test_config`（`20261115` 追加，python 题用）；唯一 `(check_id, position)`。 |
| `tasks` | `course_version_id`、`slug`、`kind`、`title`、`instructions_markdown`、`required`、`position`、`environment_key`、`notebook_template`、`available_from`、`due_at`；评分字段 `auto_test_weight`/`manual_weight`（合计 100）、`passing_score`、`minimum_auto_score`、`minimum_manual_score`、`grading_rubric`、`test_config`（`20261115095137` 追加）。 |
| `offering_task_rules` | PK `(offering_id, task_id)`；`available_from_override`、`due_at_override`、`updated_at`。 |

### 学习记录、提交与评分

| 表 | 列与约束要点 |
| --- | --- |
| `learning_records` | 唯一 `(student_id, offering_id, lesson_id)`；`last_accessed_at`、`completed_at`。 |
| `lesson_check_attempts` | `student_id`、`offering_id`、`check_id`、`answers`、`score`、`passed`、`created_at`。 |
| `notebook_workspaces` | 唯一 `(student_id, offering_id, task_id)`；`document jsonb`（≤10 MiB，`notebook_workspace_document_size`）、`revision`、`updated_at`。 |
| `submission_snapshots` | `student_id`、`offering_id`、`task_id`、`idempotency_key`；唯一 `(student_id, task_id, idempotency_key)`；`document_snapshot`（≤10 MiB）、`environment_key`、`status`。部分唯一索引 `submission_snapshots_one_pending_per_task`（未评分提交的排队约束，配合 `20261219190000` 的覆盖规则）。`authenticated` 无 INSERT 权限，提交只能走 `server_submit_notebook_snapshot`。 |
| `test_runs` | `submission_id`、`attempt`（唯一 `(submission_id, attempt)`）；`status`、`score`、`public_result`、`worker_node_key`、`lease_expires_at`、`started_at`、`completed_at`。索引 `test_runs_active_lease_idx`。 |
| `grade_feedback` | `submission_id`、`teacher_id`、`rubric`、`score`、`feedback`、`decision`、`reason`、`created_at`。 |

### 执行环境与队列

| 表 | 列与约束要点 |
| --- | --- |
| `managed_environments` | `environment_key` PK（`^[a-z0-9._-]{2,100}$`）、`display_name`、`category`（`python_basic`/`data_analysis`）、`python_version`、`image_digest`、`dependency_lock`、`status`（`unverified`/`active`/`retired`）、`created_by`、`retired_at`。 |
| `execution_nodes` | `node_key` PK；`display_name`、`status`（healthy/degraded/offline/unavailable）、`endpoint`、`image_digest`、容量与用量（`cpu_*`、`memory_*`、`disk_capacity_mib`、`active_sessions`、`active_tests`、`active_runs`）、`last_heartbeat_at`。安全认证列：`security_attested`、`seccomp_profile_digest`、`apparmor_*`、`rootless_runtime`、`network_isolation_verified`、`read_only_root_verified`、`no_host_mounts_verified`、`resource_limits_verified`、`hidden_test_isolation_verified`、`last_security_check_at`、`cpu_quota_enforced`、`hidden_test_runner_digest`、`hidden_test_verified_at`。 |
| `runtime_settings` | `setting_key` PK、`setting_value jsonb`、`description`、`updated_by`、`updated_at`。已写入的设置：`interactive.session_limit`（8）、`execution.concurrent_job_limit`（8，并描述修正见 `20261129171643`）等（见迁移 `20261128022516`、`20261128051037`）。 |
| `execution_runs` | 一次性 Notebook 运行队列：`student_id`、`offering_id`、`task_id`、`environment_key`、`idempotency_key`、`cell_index`、`document`（≤10 MiB）、`status public.run_status`、`result`（≤64 KiB）、`worker_node_key`、`lease_expires_at`、`started_at`/`completed_at`；唯一 `(student_id, idempotency_key)`；`max_runtime_seconds`（1–60，默认 60）、`trial_subscription_id`（`20261228212511`）。 |
| `lesson_check_runs` | 章节编程检测运行队列：`student_id`、`offering_id`、`check_id`、`environment_key`、`idempotency_key`、`answers`、`status`、`result`、`worker_node_key`、`lease_expires_at`；唯一 `(student_id, idempotency_key)`；`trial_subscription_id`。 |

### 订阅、组织与订单

| 表 | 列与约束要点 |
| --- | --- |
| `plans` | `code` PK；`name`、`tier`（standard/pro）、`price_monthly_cents`、`price_yearly_cents`、`currency`、`seat_limit`、`features jsonb`、`is_public`。种子：`standard` ¥49/月 ¥490/年 8 席；`pro` ¥99/月 ¥990/年 16 席；`org_standard`、`org_pro` 价格/席位列空（按合同）。 |
| `organizations` | `id`、`name`、`seat_limit`、`billing_contact`、时间戳。席位上限也受合同与增购申请影响。 |
| `organization_members` | PK `(organization_id, user_id)`；`created_at`、`removed_at`（`20261224170000`）、`is_manager`（`20261224190000`）、`join_source`（`unknown`/`manual`/`key`，`20261227184111`，默认 manual）。触发器 `organization_members_clear_manager_on_remove`、`organization_members_revoke_class_assignments`、`organization_members_reset_source`。 |
| `subscriptions` | `owner_type`、`owner_id`（account=user_id 或 organization=org_id）、`plan_code`、`status`、`billing_cycle`、`source`（`manual`/`provider`/`legacy`/`trial`）、`started_at`、`current_period_end`、`paused_remaining_days`、`cancel_at_period_end`；生命周期追加 `pause_reason`（manual/org）、`paused_duration interval`、`org_pause_until`（`20261227163552`）。唯一索引 `subscriptions_live_owner_idx`：每个 owner 最多一条 `trial/active/paused` 订阅。 |
| `subscription_members` | PK `(subscription_id, user_id)`；`removed_at`。把账号关联到组织订阅；用于席位与暂停同步。 |
| `payment_orders` | `user_id`、`plan_code`、`billing_cycle`（monthly/yearly）、`provider`（默认 manual）、`external_order_id`、`amount_cents`、`currency`、`status`、`paid_at`；唯一 `(provider, external_order_id)`。触发器 `payment_order_creation` 写审计（`private.audit_payment_order_creation`）。 |
| `organization_requests` | `organization_id`、`requested_by`、`kind`（`seat_purchase`/`invoice`）、`requested_seat_limit`（1–100000）、`invoice_title`、`tax_id`、`contact_email`、`note`、`status`（pending/approved/rejected）、`resolution_note`、`handled_by`、`handled_at`。CHECK 约束保证增购必带席位数、开票必带抬头与联系邮箱。 |

## RLS 与权限模型

权限判定集中在 `private` 函数：`has_live_auth_session()`、`is_active_user()`、`is_active_admin()`（要求 `console` 角色）、`is_active_teacher()`、`has_role()`、`has_class_role()`、`can_access_class/offering/course_version/submission`、`can_edit_course/draft_version`、`can_run_offering`、`can_submit_task`、`is_lesson_open(_for)`、`is_task_open`、`can_access_offering` 等。`has_class_role` 自 `20261228205933` 起要求账号有 live auth session、`active`、非 `must_change_password`、具备对应角色，组织班级还要求仍是组织成员；个人工作空间的教师角色仅限 `personal_owner_id`。

### 业务表策略（33 条）

| 表 | 策略 | 要点 |
| --- | --- | --- |
| `profiles` | `profiles_read_related`（SELECT）、`profiles_read_students_in_taught_classes`（SELECT，`20261217`）、`profiles_update_self_display_name`（UPDATE） | 本人、console、同班教师/学生、同班教师之间可读；仅 `authenticated` 可读列 `user_id, display_name`（列级 GRANT，见下）。 |
| `classes` | `classes_read_authorized` | `private.can_access_class(id)`。 |
| `class_memberships` | `class_memberships_read_authorized`（`20261228205933` 更新） | 本人、console、本班教师（`has_class_role`），或学生本人且具本班学生角色。 |
| `class_teachers` | `class_teachers_read_authorized` | `can_access_class(class_id)`。 |
| `courses` | `courses_read_available_or_editable` | 可编辑课程，或存在可访问的课程版本。 |
| `course_editors` | `course_editors_read_authorized` | 本人、console、可编辑该课程者。 |
| `course_versions` | `course_versions_read_authorized` | `can_access_course_version`。 |
| `class_course_offerings` | `offerings_read_authorized` | `can_access_offering`。 |
| `lessons` | `lessons_read_authorized` | `can_access_course_version`。 |
| `lesson_checks` | `lesson_checks_read_authorized` | 可编辑该课程，或 offering 内该章节已开放。 |
| `assessment_questions` | `questions_read_prompt_only_authorized` | 同上；不向学员暴露 `correct_answer`（只授必要列）。 |
| `tasks` | `tasks_read_authorized` | `can_access_course_version`。 |
| `learning_records` | `learning_records_read_owner_or_teacher`、`learning_records_write_owner`、`learning_records_update_owner` + 限制性策略 `learning_records_insert_live_workspace`、`learning_records_update_live_workspace`（`20261228`） | 学生写需 `can_submit_task` 级别的 live workspace 授权（工作空间有有效订阅且学生有班级授权），写权限只有 `last_accessed_at` 列。 |
| `lesson_check_attempts` | `attempts_read_owner_or_teacher` | 本人、console、班级教师；写入仅通过 RPC。 |
| `notebook_workspaces` | `notebook_read_owner_or_teacher`、`notebook_insert_owner`、`notebook_update_owner` + 限制性 `notebook_insert_live_workspace`、`notebook_update_live_workspace` | 读写需 offering 可运行/任务开放，且 restrictive 策略要求 `student_can_write_offering`。 |
| `submission_snapshots` | `submissions_read_authorized`、`submissions_insert_owner` | 读由 `can_read_submission`；`authenticated` 的 INSERT 随后被 `20261115` 撤销，实际仅 service_role 写。 |
| `test_runs` | `test_runs_read_authorized` | `can_read_submission`。 |
| `grade_feedback` | `feedback_read_authorized` | 本人、console、班级教师。 |
| `audit_events` | `audit_events_admin_read` | `is_active_admin()`（console）。 |
| `course_review_events` | `course_review_events_read_authorized` | console 或课程编辑者。 |
| `execution_runs` | `execution_runs_read_owner` | 仅 `student_id = auth.uid()`；service_role 可写。 |
| `lesson_check_runs` | `check_runs_read_owner` | 仅本人；service_role 可写。 |

> 其余表（`user_roles`、`role_activations`、`pending_registrations`、`trial_grants`、`registration_keys`、`registration_rate_limits`、`plans`、`organizations`、`organization_members`、`subscriptions`、`subscription_members`、`payment_orders`、`organization_requests`、`managed_environments`、`execution_nodes`、`runtime_settings`）未向 `authenticated`/`anon` 授权或仅通过 RPC 访问；其 RLS 已启用并从 `anon`/`authenticated` 撤销全部权限，访问只经 API 的 service_role 或 `security definer` RPC。

### 列级与表级授权要点

- `authenticated` 一般只有业务表 `SELECT`（受 RLS 过滤），可写的列仅：`learning_records.last_accessed_at`（INSERT/UPDATE）、`notebook_workspaces.(document,revision,updated_at)`（INSERT/UPDATE）、`profiles` 无直接 UPDATE 授权（更新走 `server_update_profile`）。
- `profiles` 对 `authenticated` 只授 `select (user_id, display_name)`；`tasks` 追加 `select (environment_key)`；`assessment_questions` 不含 `correct_answer`。
- `submission_snapshots` 的 `authenticated` INSERT 在 `20261115` 被撤销，提交必须经 `server_submit_notebook_snapshot`（service_role）。
- `service_role` 对多数业务表有完整 CRUD；对 `course_review_events` 仅 `SELECT, INSERT`；对 `execution_runs` 仅 `SELECT, INSERT, UPDATE`；`lesson_check_runs` 通过 RPC 操作（表级 `revoke all ... from public, anon, authenticated`）。
- 迁移 `20261115130631` 设置了 `alter default privileges ... revoke execute on functions from public`，之后新建函数若无显式 `GRANT` 就没有外部 EXECUTE 权限；完整函数授权见 [`rpc-catalog.md`](./rpc-catalog.md)。

## 触发器与函数

- `profiles_sync_primary_user_role`：`profiles.role` 变化时写入 `user_roles`。
- `organization_members_clear_manager_on_remove`：移除组织成员时清除 `is_manager`。
- `organization_members_revoke_class_assignments`：成员退出/删除时，撤销其在组织班级的成员身份与教师关系（不删除历史提交/审计/Key）。
- `organization_members_reset_source`：成员移除再恢复时重置 `join_source`。
- `classes_workspace_fixed`：禁止修改班级工作空间归属（`workspace_type`、`personal_owner_id`、`organization_id`）。
- `payment_order_creation`：订单创建时写 `audit_events`。
- 其余函数（含辅助判定、队列、订阅生命周期）见 [`rpc-catalog.md`](./rpc-catalog.md)。

## 索引与约束要点

（完整 43 条索引分散在各迁移中，以下为设计与排查常用项）

- `class_memberships_student_active_idx`、`organization_members_active_idx`、`subscription_members_user_idx`：仅覆盖未移除记录。
- `subscriptions_live_owner_idx`：每 owner 最多一条 live 订阅；历史订阅保留。
- `pending_registrations_username_unique_idx`、`profiles_email_unique_idx`：注册唯一性。
- `submission_snapshots_one_pending_per_task`：每个任务最多一条待处理提交（后续 `20261219190000` 调整覆盖语义）。
- `execution_runs_queue_idx`、`execution_runs_lease_idx`、`check_runs_queued_idx`、`test_runs_active_lease_idx`：队列表领取与过期租约扫描。
- `execution_runs_trial_student_recent_idx`、`lesson_check_runs_trial_student_recent_idx`：试用配额统计（每日 10 次、并发 1）。
- 大字段限制：`notebook_workspaces.document`、`submission_snapshots.document_snapshot`、`execution_runs.document`、`lesson_check_runs.answers` ≤ 10 MiB；`execution_runs.result`/`lesson_check_runs.result` ≤ 64 KiB。
