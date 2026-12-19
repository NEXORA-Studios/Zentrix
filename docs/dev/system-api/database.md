# 数据库：表、枚举、约束、RLS

> 全部定义在 `supabase/migrations/*.sql`（17 个迁移）。本表反映**最终态**（最后一个迁移 `20261129171643`）。所有 `public.*` 表均 `enable row level security`。

## 枚举

| 枚举 | 值 | 定义于 |
| --- | --- | --- |
| `app_role` | `student`, `teacher`, `admin` | `20261115071047` |
| `account_status` | `active`, `disabled` | `20261115071047` |
| `course_status` | `draft`, `in_review`, `published`, `withdrawn` | `20261115071047` |
| `version_status` | `draft`, `in_review`, `published`, `withdrawn` | `20261115071047` |
| `offering_status` | `active`, `completed`, `disabled` | `20261115071047` |
| `task_kind` | `notebook`, `project` | `20261115071047` |
| `submission_status` | `queued`, `running`, `completed`, `system_failure` | `20261115071047` |
| `test_status` | `queued`, `running`, `passed`, `failed`, `timeout`, `resource_limit`, `system_failure` | `20261115071047` |
| `feedback_decision` | `needs_revision`, `passed` | `20261115071047` |
| `run_status` | `queued`, `running`, `completed`, `failed`, `timeout`, `resource_limit`, `system_failure` | `20261129143251` |

> `classes.status` 与 `managed_environments.status` / `execution_nodes.status` 是 `text` + `check`，非枚举。

## 表清单（27 张）

### 账号与组织

#### `profiles`
- PK `user_id uuid` → `auth.users(id) on delete restrict`
- `username text` unique，`lower()` + `~ '^[a-z0-9._-]{3,40}$'`
- `display_name text`（trim 1–80）
- `role app_role`、`status account_status` default `active`
- `must_change_password boolean` default `true`
- `created_at` / `updated_at`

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

| 表 | authenticated 可 SELECT 的列 | 仅 service_role / RPC 可见的列 |
| --- | --- | --- |
| `profiles` | `user_id, username, display_name, role, status, created_at, updated_at` | `must_change_password`（UPDATE 仅 display_name） |
| `lessons` | `id, course_version_id, slug, title, position, required, available_from` | `content_markdown`（经 `get_lesson_content`） |
| `tasks` | `id, course_version_id, slug, kind, title, required, position, available_from, due_at` | `instructions_markdown, notebook_template, environment_key, test_config, grading_rubric, auto_test_weight, ...`（经 `get_task_content` / `teacher_get_*`） |
| `assessment_questions` | `id, check_id, kind, prompt_markdown, options, points, position` | `correct_answer, test_config`（经 `teacher_get_course_detail`） |
| `classes, class_memberships, class_teachers, courses, course_editors, course_versions, class_course_offerings, lesson_checks, learning_records, lesson_check_attempts, notebook_workspaces, submission_snapshots, test_runs, grade_feedback` | 全列 SELECT | 写入走 RPC 或（admin）service_role |
| `audit_events` | 仅 admin（`is_active_admin`）SELECT | INSERT 仅 service_role |
| `managed_environments, execution_nodes, runtime_settings, lesson_prerequisites, offering_lesson_rules, offering_task_rules, course_review_events` | 无 grant（仅 service_role；`course_review_events` 有 authenticated SELECT） | — |

> `notebook_workspaces`：authenticated 有 `INSERT (student_id, offering_id, task_id, document, revision, updated_at)` 与 `UPDATE (document, revision, updated_at)`——这是学生**唯一直接写表**的路径（乐观锁保存，见 [interaction-patterns.md](./interaction-patterns.md#notebook-保存)）。

## RLS 策略一览

37 条策略（36 条在 `20261115071047` / `20261115095137` / `20261115130631`，1 条在 `20261129143251`）。所有策略 `to authenticated`，`using`/`with check` 调 `private.*` 函数。

### 读策略（SELECT）

| 表 | 策略 | 逻辑（简） |
| --- | --- | --- |
| `profiles` | `profiles_read_related` | 自己 / admin / 同班 teacher |
| `classes` | `classes_read_authorized` | `can_access_class(id)` |
| `class_memberships` | `class_memberships_read_authorized` | 自己 / admin / 同班 teacher |
| `class_teachers` | `class_teachers_read_authorized` | 自己 / admin / `can_access_class` |
| `courses` | `courses_read_available_or_editable` | `can_edit_course` 或有可访问 version |
| `course_editors` | `course_editors_read_authorized` | 自己 / admin / `can_edit_course` |
| `course_versions` | `course_versions_read_authorized` | `can_access_course_version(id)` |
| `class_course_offerings` | `offerings_read_authorized` | `can_access_offering(id)` |
| `lessons` | `lessons_read_authorized` | 版本可访问 |
| `lesson_checks` | `lesson_checks_read_authorized` | 版本可访问 |
| `assessment_questions` | `questions_read_prompt_only_authorized` | 课程编辑（含答案）或 lesson 已开放（仅 prompt） |
| `tasks` | `tasks_read_authorized` | 版本可访问 |
| `learning_records` | `learning_records_read_owner_or_teacher` | 自己 / admin / 同班 teacher |
| `lesson_check_attempts` | `attempts_read_owner_or_teacher` | 自己 / admin / 同班 teacher |
| `notebook_workspaces` | `notebook_read_owner_or_teacher` | 自己 / admin / 同班 teacher |
| `submission_snapshots` | `submissions_read_authorized` | `can_read_submission(id)` |
| `test_runs` | `test_runs_read_authorized` | `can_read_submission(submission_id)` |
| `grade_feedback` | `feedback_read_authorized` | `can_read_submission(submission_id)` |
| `audit_events` | `audit_events_admin_read` | `is_active_admin()` |
| `course_review_events` | `course_review_events_read_authorized` | 课程可访问 |
| `execution_runs` | `execution_runs_read_owner` | `student_id = auth.uid()` |

### 写策略（INSERT/UPDATE/DELETE）

| 表 | 策略 | 逻辑 |
| --- | --- | --- |
| `profiles` | `profiles_update_self_display_name` | 自己且 active，仅 display_name |
| `learning_records` | `learning_records_write_owner`（insert）/ `learning_records_update_owner`（update） | `student_id=auth.uid()` + `can_run_offering` + lesson 属于 offering |
| `notebook_workspaces` | `notebook_insert_owner` / `notebook_update_owner` | `student_id=auth.uid()` + `can_run_offering` + `is_task_open` + kind=notebook |
| `submission_snapshots` | `submissions_insert_owner` | `student_id=auth.uid()` + `can_submit_task` + kind=notebook |
| `storage.objects`（course-content） | `course_content_insert_editors` / `update_editors` / `delete_editors` | teacher + `can_edit_draft_version` + lesson 属于 version |
| `storage.objects`（learner-files） | `learner_files_insert_owner` / `update_owner` / `delete_owner` | `student_id=auth.uid()` + `can_run_offering` |
| `storage.objects`（submission-snapshots） | `submission_snapshots_read_related` | 见 [storage.md](./storage.md) |

> 其余表（`classes`/`courses`/`course_versions`/`tasks`/`assessment_questions`/`managed_environments`/`execution_nodes`/`runtime_settings`/`audit_events`/`course_review_events`）对 `authenticated` **无 INSERT/UPDATE/DELETE grant**——所有变更走 `public.*` RPC（`security definer` 绕过 RLS）或 service_role 客户端。

## 索引

业务索引（`20261115071047`）：`offering_lesson_rules(lesson_id, offering_id)`、`tasks(course_version_id, position)`、`offering_task_rules(task_id, offering_id)`、`learning_records(student_id, offering_id)`、`lesson_check_attempts(student_id, offering_id, created_at desc)`、`notebook_workspaces(student_id, offering_id)`、`submission_snapshots(student_id, offering_id, created_at desc)`、`test_runs(submission_id, created_at desc)`、`grade_feedback(submission_id, created_at desc)`、`audit_events(created_at desc)`、`course_review_events(course_id, created_at desc)`。

部分唯一索引：`submission_snapshots_one_pending_per_task` on `(student_id, task_id) where status in ('queued','running')`——保证同一学生同一任务最多一个进行中提交。

## 无 RLS 的表

`lesson_prerequisites` / `offering_lesson_rules` / `offering_task_rules` 启用 RLS 但**无策略**且对 `authenticated` 无 grant → 客户端不可见，仅 service_role 与 RPC 内部读。
