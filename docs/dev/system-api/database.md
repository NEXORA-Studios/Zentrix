# 数据库：表、枚举、约束、RLS

> 全部定义在 `supabase/migrations/*.sql`（最后一个迁移 `20261226140840_atomic_api_writes.sql`）。以下按仓库迁移描述，不代表远端已应用。下文旧 RLS 策略名和权限表中的 admin 特权指 `private.is_active_admin()`（现为 `console`），不是组织管理员。所有 `public.*` 表均 `enable row level security`。

## 枚举

| 枚举                      | 值                                                                                        | 定义于           |
| ------------------------- | ----------------------------------------------------------------------------------------- | ---------------- |
| `app_role`                | `student`, `teacher`, `admin`, `console` | `20261115071047`、`20261225120000` |
| `account_status`          | `active`, `disabled`                                                                      | `20261115071047` |
| `course_status`           | `draft`, `in_review`, `published`, `withdrawn`                                            | `20261115071047` |
| `version_status`          | `draft`, `in_review`, `published`, `withdrawn`                                            | `20261115071047` |
| `offering_status`         | `active`, `completed`, `disabled`                                                         | `20261115071047` |
| `task_kind`               | `notebook`, `project`                                                                     | `20261115071047` |
| `submission_status`       | `queued`, `running`, `completed`, `system_failure`                                        | `20261115071047` |
| `test_status`             | `queued`, `running`, `passed`, `failed`, `timeout`, `resource_limit`, `system_failure`    | `20261115071047` |
| `feedback_decision`       | `needs_revision`, `passed`                                                                | `20261115071047` |
| `run_status`              | `queued`, `running`, `completed`, `failed`, `timeout`, `resource_limit`, `system_failure` | `20261129143251` |
| `subscription_status`     | `trial`, `active`, `paused`, `expired`, `cancelled`                                       | `20261220120000` |
| `subscription_owner_type` | `account`, `organization`                                                                 | `20261220120000` |
| `billing_cycle`           | `monthly`, `yearly`, `manual`                                                             | `20261220120000` |
| `payment_order_status`    | `pending`, `paid`, `cancelled`                                                            | `20261220120000` |

> `classes.status` 与 `managed_environments.status` / `execution_nodes.status` 是 `text` + `check`，非枚举。

## 表清单（41 张）

### 账号与组织

#### `profiles`

- PK `user_id uuid` → `auth.users(id) on delete restrict`
- `username text` unique，`lower()` + `~ '^[a-z0-9._-]{3,40}$'`
- `display_name text`（trim 1–80）
- `email text`（开放账户经验证的登录邮箱；统一账户为 null；唯一索引 `profiles_email_unique_idx`）
- `contact_email text`（联系邮箱，可空；当前开放账户与登录邮箱同步，统一账户为 null；`20261226020000_profile_contact_email.sql`）
- `avatar_url text`（Vercel Blob 公开 URL，可空；`20261226010000_profile_avatar.sql`）
- `role app_role`、`status account_status` default `active`
- `must_change_password boolean` default `true`
- `get_my_profile()` 返回 `email`、`contact_email`、`avatar_url`、`account_mode`（由 `email` 是否为空推导）、`created_at` 以及角色集合
- `created_at` / `updated_at`

#### `user_roles` / `trial_grants` / `subscription_members` / `registration_keys` / `registration_rate_limits`（20261221090000）

- `user_roles`：PK `(user_id, role)` → `profiles`；`profiles.role` 为**主角色**，触发器 `profiles_sync_primary_user_role` 仅在已激活时把主角色并入 `user_roles`；`get_my_profile().roles` 从该表聚合。角色语义：`student` 学员、`teacher` 教师、`admin` 组织管理员、`console` 平台运维（`20261225120000` 新增枚举，`20261225120100` 将历史平台管理员迁移为 `console`，并把现有 `organization_members.is_manager` 回填为 `admin` 角色；`private.is_active_admin()` 现按 `console` 判定）。
- `trial_grants`：`email` unique（小写）、`user_id` unique → `profiles`、`started_at`/`expires_at`；每邮箱仅一次 7 天试用。
- `subscription_members`：`(subscription_id, user_id)` 席位占用，`removed_at` 释放；教师激活时占本人席位，学员激活在找到教师个人订阅时占席，不等同于组织成员。
- `registration_keys`：`class_id`、`created_by`、`code` 明文 unique（6–16 位大写字母数字）、`max_uses`、`used_count`、`expires_at`、`revoked_at`。
- `profiles.role_activated`：默认 `true`；新注册账号先为 `false`（不写入 `user_roles`），激活角色时置 `true`。
- `subscriptions.pause_reason`：`manual`/`org`，区分管理员手动暂停与组织优先自动暂停（`20261224170000`）。
- `organization_members.removed_at`：成员移除时间，组织席位计数只统计 `removed_at is null`。
- `organization_members.is_manager`：组织管理员标记（决定其在组织工作台中管理哪个组织），移除成员时触发器自动清为 `false`；平台运维通过 `admin_set_organization_manager` 设为 `true` 时同步授予 `admin` 角色，供组织管理端入口使用。
- `organization_requests`：`organization_id`、`requested_by`、`kind(seat_purchase/invoice)`、`requested_seat_limit`、`invoice_title`、`tax_id`、`contact_email`、`note`、`status(pending/approved/rejected)`、`resolution_note`、`handled_by`、`handled_at`。
- `role_activations`：`(user_id, role)` PK → `profiles`；`key_code`/`class_id`/`activated_at`；记录待激活角色及学员绑定的注册 Key。
- `pending_registrations`：`user_id` PK → `auth.users`、`username`（`20261226040000` 起唯一）/`display_name`/`email`/`primary_role`/`key_code`；开放账户等待邮箱确认期间的暂存数据，验证码确认时由 `server_complete_pending_registration` 完成开户并删除，已确认但无档案时登录补办；注册前同时校验 `profiles.username` 与待确认注册用户名。
- `registration_rate_limits`：`ip` PK、`window_started_at`、`attempts`；注册与重发各 5 次/小时/IP，重发键加 `resend:` 前缀。
- `profiles.email`：开放账户的真实登录邮箱（可在个人中心修改并同步 Auth；统一账户为 null），唯一索引 `profiles_email_unique_idx`；历史统一账户的 `@app.zentrix` 虚拟域已在 `20261226020000` 清理。
- `execution_runs.max_runtime_seconds`：默认 60，试用账号由 `server_request_notebook_run` 写入 15，executor 按此限制沙箱超时。

#### `plans`（20261220120000）

- PK `code text`，`name`、`tier`（standard/pro）
- `price_monthly_cents` / `price_yearly_cents`（可为 null，组织套餐按账号数报价）
- `currency` default `'CNY'`、`seat_limit`、`features jsonb`、`is_public`
- 种子：`standard`（¥49/¥490，8 座）、`pro`（¥99/¥990，16 座）、`org_standard`、`org_pro`

#### `organizations` / `organization_members`（20261220120000）

- `organizations`：PK `id`、`name`、`seat_limit`、`billing_contact`
- `organization_members`：PK `(organization_id, user_id)`，成员占一个席位；退出/停用即释放

#### `subscriptions`（20261220120000）

- PK `id`、`owner_type`（account/organization）、`owner_id`、`plan_code` → `plans`
- `status`（trial/active/paused/expired/cancelled）、`billing_cycle`、`source`（manual/provider/legacy/trial）
- `started_at`、`current_period_end`（null = 不限期）、`paused_remaining_days`、`cancel_at_period_end`
- 部分唯一索引 `subscriptions_live_owner_idx` on `(owner_type, owner_id) where status in ('trial','active','paused')`
- 迁移时为既有 profiles 回填了 `legacy` 订阅（admin → `pro`，其余 → `standard`，无到期日）

#### `payment_orders`（20261220120000）

- PK `id`、`user_id` → `profiles`、`plan_code` → `plans`、`billing_cycle`（仅 monthly/yearly）
- `provider`（默认 `manual`）、`external_order_id`、`amount_cents`、`currency`、`status`（pending/paid/cancelled）、`paid_at`
- unique `(provider, external_order_id)`；`20261226140840` 增加创建订单审计触发器 `private.audit_payment_order_creation()`；状态转换与收款开通由 `server_transition_payment_order` 处理。

#### 读取与写入边界

- `plans.features` 描述套餐，不直接授予 `console`。组织合同上限在 `organizations.seat_limit`，不是组织套餐的 `plans.seat_limit`。部分列表有限额，不能用当前页人数替代总数。
- 组织成员移除触发 `private.clear_org_manager_on_remove()`；经理标记与 `user_roles.admin` 是两种记录。工作台优先读取一条经理关系，申请须核对具体组织。
- 组织暂停保存 `paused_remaining_days` 和 `pause_reason`，不保存原状态。恢复、自然到期与续费限制见 [RPC 目录](./rpc-catalog.md)。
- `20261226140840` 还引入待注册、资料、改密记录、角色、组织、订阅的服务专用事务 RPC；不跨 Auth 与数据库保证原子性。

#### `classes`

- PK `id uuid`
- `name text`（trim 1–120）、`timezone text` default `'Asia/Shanghai'`
- `status text` in `active`/`completed`/`disabled`
- `ended_at timestamptz`（`check`: `(status='completed') = (ended_at is not null) or status='disabled'`）

#### `class_memberships`

- PK `id uuid`
- `class_id` → `classes`、`student_id` → `profiles`
- `assigned_at`、`removed_at`
- unique `(class_id, student_id)`

#### `class_teachers`

- `class_id` → `classes`、`teacher_id` → `profiles`、`assigned_at`
- 无显式 PK（复合唯一由业务保证）

### 课程内容

#### `courses`

- PK `id uuid`
- `slug text` unique `~ '^[a-z0-9-]{2,100}$'`
- `title`（trim 1–180）、`summary text` default `''`
- `status course_status` default `draft`
- `owner_id` → `profiles`、`created_at` / `updated_at`

#### `course_editors`

- `course_id` → `courses`、`teacher_id` → `profiles`、`is_owner boolean`、`assigned_at`

#### `course_versions`

- PK `id uuid`
- `course_id` → `courses`、`version_number integer > 0`
- `status version_status` default `draft`
- `title`（trim 1–180）、`description text` default `''`
- `created_by` → `profiles`、`created_at`、`published_at timestamptz`
- `check`: `(status='published') = (published_at is not null) or status='withdrawn'`
- unique `(course_id, version_number)`、`(id, course_id)`

#### `lessons`

- PK `id uuid`、`course_version_id` → `course_versions`
- `slug` `~ '^[a-z0-9-]{2,100}$'`、`title`（trim 1–180）
- `content_markdown text` default `''`（**对 authenticated 无 SELECT grant**）
- `position integer >= 0`、`required boolean` default `true`、`available_from timestamptz`
- unique `(course_version_id, slug)`、`(course_version_id, position)`

#### `lesson_prerequisites`

- `lesson_id` / `prerequisite_lesson_id` → `lessons`，`check (lesson_id <> prerequisite_lesson_id)`
- 无 RLS 策略（对 authenticated 无 grant，仅 service_role 可见）

#### `lesson_checks`

- PK `id uuid`、`lesson_id` → `lessons` unique
- `title`（trim 1–180）、`passing_score numeric(6,2)` default 100，`between 0 and 100`

#### `assessment_questions`

- PK `id uuid`、`check_id` → `lesson_checks`
- `kind text` in `single_choice`/`multiple_choice`/`boolean`/`python`
- `prompt_markdown text`、`options jsonb` default `'[]'`、`points numeric(6,2) > 0`、`position integer >= 0`
- `correct_answer jsonb`（**对 authenticated 无 SELECT grant**）
- `test_config jsonb`（**对 authenticated 无 SELECT grant**；`20261115095137` 加列）
- check: `kind='python' or correct_answer is not null`；`multiple_choice` → answer 为 array；`boolean` → answer 为 boolean
- unique `(check_id, position)`

#### `tasks`

- PK `id uuid`、`course_version_id` → `course_versions`
- `slug`、`kind task_kind`、`title`、`instructions_markdown text` default `''`
- `required boolean`、`position integer >= 0`、`environment_key text`
- `notebook_template jsonb`（**对 authenticated 无 SELECT grant**）
- `available_from` / `due_at timestamptz`
- `check`: `(kind='notebook') or notebook_template is null`
- unique `(course_version_id, slug)`、`(course_version_id, position)`
- 后续加列（`20261115095137`）：`auto_test_weight`/`manual_weight`（和=100）、`passing_score`、`minimum_auto_score`/`minimum_manual_score`、`grading_rubric jsonb`、`test_config jsonb`

#### `offering_lesson_rules` / `offering_task_rules`

- `offering_id` → `class_course_offerings`、`lesson_id`/`task_id`
- `open_at_override` / `available_from_override` / `due_at_override timestamptz`、`prerequisites_waived boolean`（仅 lesson 规则）、`updated_at`
- 无 RLS 策略（对 authenticated 无 grant）

### 班级与开设

#### `class_course_offerings`

- PK `id uuid`
- `class_id` → `classes`、`course_version_id` → `course_versions`
- `name`（trim 1–180）、`timezone text`、`status offering_status` default `active`
- `started_at` default now()、`ended_at`、`created_at`
- `check`: `(status='completed') = (ended_at is not null) or status='disabled'`

### 学习记录与提交

#### `learning_records`

- PK `id uuid`、`student_id`/`offering_id`/`lesson_id`
- `last_accessed_at` default now()、`completed_at timestamptz`
- unique `(student_id, offering_id, lesson_id)`

#### `lesson_check_attempts`

- PK `id uuid`、`student_id`/`offering_id`/`check_id`
- `answers jsonb`（object）、`score numeric(6,2)` 0–100、`passed boolean`、`created_at`

#### `notebook_workspaces`

- PK `id uuid`、`student_id`/`offering_id`/`task_id`
- `document jsonb` default `{"cells":[]}`（object）、`revision bigint > 0` default 1、`updated_at`
- unique `(student_id, offering_id, task_id)`

#### `submission_snapshots`

- PK `id uuid`、`student_id`/`offering_id`/`task_id`
- `idempotency_key uuid`、`document_snapshot jsonb`（object）、`environment_key text`
- `status submission_status` default `queued`、`created_at`
- unique `(student_id, task_id, idempotency_key)`
- **部分唯一索引** `submission_snapshots_one_pending_per_task` on `(student_id, task_id) where status in ('queued','running')` —— 同一学生同一任务只能有一个进行中的提交
- **批改前只保留一版**（`20261219190000`）：`server_submit_notebook_snapshot` 会原地覆盖同一 `(student_id, offering_id, task_id)` 下最新一条未批改（无 `grade_feedback`）且已终态的提交（换文档、复位 `queued`、删旧 `test_runs`，id 不变）；已批改的提交是不可变历史，再次提交新建快照

#### `test_runs`

- PK `id uuid`、`submission_id` → `submission_snapshots`
- `attempt integer > 0` default 1、`status test_status` default `queued`
- `score numeric(6,2)` 0–100、`public_result jsonb` default `'{}'`
- `started_at` / `completed_at` / `created_at`、`worker_node_key`、`lease_expires_at`（`20261115153000` 加列）
- unique `(submission_id, attempt)`

#### `grade_feedback`

- PK `id uuid`、`submission_id` → `submission_snapshots`、`teacher_id` → `profiles`
- `rubric jsonb`、`score numeric(6,2)` 0–100、`feedback text`、`decision feedback_decision`、`reason text`、`created_at`

#### `execution_runs`（`20261129143251`）

- PK `id uuid`、`student_id`/`offering_id`/`task_id`
- `environment_key` → `managed_environments`、`idempotency_key uuid`、`cell_index integer`（null 或 0–1000）
- `document jsonb`（≤10 MiB）、`status run_status` default `queued`、`result jsonb`（≤64 KiB）
- `worker_node_key` → `execution_nodes`、`lease_expires_at`
- `created_at` / `started_at` / `completed_at`
- unique `(student_id, idempotency_key)`

### 审计与治理

#### `audit_events`

- PK `id bigint generated always as identity`
- `actor_id uuid` → `profiles`（`on delete set null`）
- `action text`、`object_type text`、`object_id text`、`result text`、`reason text`、`details jsonb` default `'{}'`
- `created_at`
- 对 `authenticated` 仅 admin SELECT；INSERT 仅 service_role（通过 RPC 或 admin 客户端）

#### `course_review_events`（`20261115095137`）

- PK `id bigint identity`、`course_id`/`version_id`/`actor_id` → 各表
- `action text` in `submitted`/`approved`/`returned`、`reason text`、`created_at`
- 对 `authenticated` SELECT；INSERT 仅 service_role（RPC 内写）

### 运行时与执行节点

#### `managed_environments`

- PK `environment_key text` `~ '^[a-z0-9._-]{2,100}$'`
- `display_name`（trim 1–160）、`category text` in `python_basic`/`data_analysis`
- `python_version text`、`image_digest text`、`dependency_lock text`
- `status text` default `unverified` in `unverified`/`active`/`retired`
- `created_by` → `profiles`、`created_at`、`retired_at`
- **对 authenticated 无 grant**（仅 service_role）

#### `execution_nodes`

- PK `node_key text` `~ '^[a-z0-9._-]{2,100}$'`
- `display_name`、`status text` default `unavailable` in `healthy`/`degraded`/`offline`/`unavailable`
- `endpoint`、`image_digest`
- 容量：`cpu_capacity`/`memory_capacity_mib`/`disk_capacity_mib`/`cpu_used`/`memory_used_mib`
- 并发：`active_sessions`/`active_tests`/`active_runs`（`20261129143251` 加）
- 安全：`security_attested`/`seccomp_profile_digest`/`apparmor_profile_digest`/`apparmor_profile_name`/`rootless_runtime`/`network_isolation_verified`/`read_only_root_verified`/`no_host_mounts_verified`/`resource_limits_verified`/`hidden_test_isolation_verified`/`last_security_check_at`（`20261115153000` 加）
- `cpu_quota_enforced boolean`（`20261129141939` 加）
- `last_heartbeat_at` / `updated_at`
- **对 authenticated 无 grant**（仅 service_role）

#### `runtime_settings`

- PK `setting_key text` `~ '^[a-z0-9._-]{2,100}$'`
- `setting_value jsonb`（任意 JSON 类型）、`description text`、`updated_by` → `profiles`、`updated_at`
- **对 authenticated 无 grant**（仅 service_role）
- 已知 key：`execution.concurrent_job_limit`（默认 8，上限 8）、`interactive.session_limit`（8，fail-closed 控制面用，当前无交互会话）

## 列级授权矩阵

`20261115071047` 的 `grant` 块定义了 `authenticated` 的可见列。**敏感列只能经 RPC 读**：

| 表                                                                                                                                                                                                                                           | authenticated 可 SELECT 的列                                                           | 仅 service_role / RPC 可见的列                                                                                                                             |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles`                                                                                                                                                                                                                                   | `user_id, username, display_name, role, status, created_at, updated_at`                | `must_change_password`（UPDATE 仅 display_name）                                                                                                           |
| `lessons`                                                                                                                                                                                                                                    | `id, course_version_id, slug, title, position, required, available_from`               | `content_markdown`（经 `get_lesson_content`）                                                                                                              |
| `tasks`                                                                                                                                                                                                                                      | `id, course_version_id, slug, kind, title, required, position, available_from, due_at` | `instructions_markdown, notebook_template, environment_key, test_config, grading_rubric, auto_test_weight, ...`（经 `get_task_content` / `teacher_get_*`） |
| `assessment_questions`                                                                                                                                                                                                                       | `id, check_id, kind, prompt_markdown, options, points, position`                       | `correct_answer, test_config`（经 `teacher_get_course_detail`）                                                                                            |
| `classes, class_memberships, class_teachers, courses, course_editors, course_versions, class_course_offerings, lesson_checks, learning_records, lesson_check_attempts, notebook_workspaces, submission_snapshots, test_runs, grade_feedback` | 全列 SELECT                                                                            | 写入走 RPC 或（admin）service_role                                                                                                                         |
| `audit_events`                                                                                                                                                                                                                               | 仅 admin（`is_active_admin`）SELECT                                                    | INSERT 仅 service_role                                                                                                                                     |
| `managed_environments, execution_nodes, runtime_settings, lesson_prerequisites, offering_lesson_rules, offering_task_rules, course_review_events`                                                                                            | 无 grant（仅 service_role；`course_review_events` 有 authenticated SELECT）            | —                                                                                                                                                          |
| `plans, organizations, organization_members, subscriptions, payment_orders`                                                                                                                                                                  | 无 grant（仅 service_role；用户侧授权查询走 `get_my_entitlement()`）                   | —                                                                                                                                                          |

> `notebook_workspaces`：authenticated 有 `INSERT (student_id, offering_id, task_id, document, revision, updated_at)` 与 `UPDATE (document, revision, updated_at)`——这是学生**唯一直接写表**的路径（乐观锁保存，见 [interaction-patterns.md](./interaction-patterns.md#notebook-保存乐观锁)）。

## RLS 策略一览

37 条策略（36 条在 `20261115071047` / `20261115095137` / `20261115130631`，1 条在 `20261129143251`）。所有策略 `to authenticated`，`using`/`with check` 调 `private.*` 函数。

### 读策略（SELECT）

| 表                       | 策略                                     | 逻辑（简）                                      |
| ------------------------ | ---------------------------------------- | ----------------------------------------------- |
| `profiles`               | `profiles_read_related`                  | 自己 / admin / 同班 teacher                     |
| `classes`                | `classes_read_authorized`                | `can_access_class(id)`                          |
| `class_memberships`      | `class_memberships_read_authorized`      | 自己 / admin / 同班 teacher                     |
| `class_teachers`         | `class_teachers_read_authorized`         | 自己 / admin / `can_access_class`               |
| `courses`                | `courses_read_available_or_editable`     | `can_edit_course` 或有可访问 version            |
| `course_editors`         | `course_editors_read_authorized`         | 自己 / admin / `can_edit_course`                |
| `course_versions`        | `course_versions_read_authorized`        | `can_access_course_version(id)`                 |
| `class_course_offerings` | `offerings_read_authorized`              | `can_access_offering(id)`                       |
| `lessons`                | `lessons_read_authorized`                | 版本可访问                                      |
| `lesson_checks`          | `lesson_checks_read_authorized`          | 版本可访问                                      |
| `assessment_questions`   | `questions_read_prompt_only_authorized`  | 课程编辑（含答案）或 lesson 已开放（仅 prompt） |
| `tasks`                  | `tasks_read_authorized`                  | 版本可访问                                      |
| `learning_records`       | `learning_records_read_owner_or_teacher` | 自己 / admin / 同班 teacher                     |
| `lesson_check_attempts`  | `attempts_read_owner_or_teacher`         | 自己 / admin / 同班 teacher                     |
| `notebook_workspaces`    | `notebook_read_owner_or_teacher`         | 自己 / admin / 同班 teacher                     |
| `submission_snapshots`   | `submissions_read_authorized`            | `can_read_submission(id)`                       |
| `test_runs`              | `test_runs_read_authorized`              | `can_read_submission(submission_id)`            |
| `grade_feedback`         | `feedback_read_authorized`               | `can_read_submission(submission_id)`            |
| `audit_events`           | `audit_events_admin_read`                | `is_active_admin()`                             |
| `course_review_events`   | `course_review_events_read_authorized`   | 课程可访问                                      |
| `execution_runs`         | `execution_runs_read_owner`              | `student_id = auth.uid()`                       |

### 写策略（INSERT/UPDATE/DELETE）

| 表                                        | 策略                                                                                | 逻辑                                                                          |
| ----------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `profiles`                                | `profiles_update_self_display_name`                                                 | 自己且 active，仅 display_name                                                |
| `learning_records`                        | `learning_records_write_owner`（insert）/ `learning_records_update_owner`（update） | `student_id=auth.uid()` + `can_run_offering` + lesson 属于 offering           |
| `notebook_workspaces`                     | `notebook_insert_owner` / `notebook_update_owner`                                   | `student_id=auth.uid()` + `can_run_offering` + `is_task_open` + kind=notebook |
| `submission_snapshots`                    | `submissions_insert_owner`                                                          | `student_id=auth.uid()` + `can_submit_task` + kind=notebook                   |
| `storage.objects`（course-content）       | `course_content_insert_editors` / `update_editors` / `delete_editors`               | teacher + `can_edit_draft_version` + lesson 属于 version                      |
| `storage.objects`（learner-files）        | `learner_files_insert_owner` / `update_owner` / `delete_owner`                      | `student_id=auth.uid()` + `can_run_offering`                                  |
| `storage.objects`（submission-snapshots） | `submission_snapshots_read_related`                                                 | 见 [storage.md](./storage.md)                                                 |

> 其余表（`classes`/`courses`/`course_versions`/`tasks`/`assessment_questions`/`managed_environments`/`execution_nodes`/`runtime_settings`/`audit_events`/`course_review_events`）对 `authenticated` **无 INSERT/UPDATE/DELETE grant**——所有变更走 `public.*` RPC（`security definer` 绕过 RLS）或 service_role 客户端。

## 索引

业务索引（`20261115071047`）：`offering_lesson_rules(lesson_id, offering_id)`、`tasks(course_version_id, position)`、`offering_task_rules(task_id, offering_id)`、`learning_records(student_id, offering_id)`、`lesson_check_attempts(student_id, offering_id, created_at desc)`、`notebook_workspaces(student_id, offering_id)`、`submission_snapshots(student_id, offering_id, created_at desc)`、`test_runs(submission_id, created_at desc)`、`grade_feedback(submission_id, created_at desc)`、`audit_events(created_at desc)`、`course_review_events(course_id, created_at desc)`。

部分唯一索引：`submission_snapshots_one_pending_per_task` on `(student_id, task_id) where status in ('queued','running')`——保证同一学生同一任务最多一个进行中提交。

## 启用 RLS 且无客户端策略的表

`lesson_prerequisites` / `offering_lesson_rules` / `offering_task_rules` / `plans` / `organizations` / `organization_members` / `organization_requests` / `subscriptions` / `payment_orders` / `user_roles` / `trial_grants` / `subscription_members` / `registration_keys` / `registration_rate_limits` / `pending_registrations` / `role_activations` 启用 RLS 但**无策略**且对 `authenticated` 无 grant → 客户端不可见，仅 service_role 与 RPC 内部读。
