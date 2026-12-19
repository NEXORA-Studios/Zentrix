# RPC 与函数目录

> 全部函数定义在 `supabase/migrations/*.sql`。所有 `public.*` 与 `private.*` 函数均为 `security definer` + `set search_path = ''`（除 `private.job_limit` / `private.task_requires_hidden_isolation` 为 `security invoker`）。授予角色只是第一道门，**函数体内必重复校验** `auth.uid()` / `auth.role()` / `private.is_active_*()`。

## 错误码约定

| errcode | 含义                                                                           | 前端映射                      |
| ------- | ------------------------------------------------------------------------------ | ----------------------------- |
| `42501` | 权限不足 / 角色不符 / 资源不可用                                               | `invalid` / `error`           |
| `22023` | 入参非法 / 业务校验失败                                                        | `invalid` / `error`           |
| `55000` | 业务前置条件不满足（无草稿、环境未 active、节点不达标）                        | `unavailable`（run）/ `error` |
| `P0002` | 实体不存在                                                                     | `error` / `notFound`          |
| `28000` | 未认证                                                                         | `invalid`                     |
| `23505` | 唯一冲突（乐观锁 / 幂等键）                                                    | `conflict` / `pending`        |
| `0A000` | 历史：编程题无判分链路（`submit_lesson_check` 自 `20261211120000` 起不再抛出） | —                             |

## private.* 辅助函数

全部 `security definer` + `stable`（除 `task_requires_hidden_isolation` 为 `immutable`、`security invoker`）。授予 `authenticated`（除 `job_limit` / `running_job_count` / `task_requires_hidden_isolation` 无 grant，仅内部调用）。

| 函数                                            | 参数             | 返回    | 作用                                                                                                                                                   |
| ----------------------------------------------- | ---------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `has_live_auth_session()`                       | —                | boolean | `auth.uid()` 非空且 `auth.sessions` 存在未过期会话；无 session_id 时退化为 JWT sub 存在                                                                |
| `is_active_user()`                              | —                | boolean | `has_live_auth_session` 且 profile `status='active'` 且 `not must_change_password`                                                                     |
| `is_active_admin()`                             | —                | boolean | 同上 + `role='admin'`                                                                                                                                  |
| `is_active_teacher()`                           | —                | boolean | 同上 + `role='teacher'`                                                                                                                                |
| `has_class_role(p_class_id, p_role)`            | class, role      | boolean | 活跃用户 + 指定角色 + 在该班有 membership/teacher 记录                                                                                                 |
| `can_access_class(p_class_id)`                  | class            | boolean | admin 或同班 teacher/student 且 class 未 disabled                                                                                                      |
| `can_access_offering(p_offering_id)`            | offering         | boolean | admin / teacher（published + class 非 disabled）/ student（published + class 非 disabled + 可运行窗口）                                                |
| `can_run_offering(p_offering_id)`               | offering         | boolean | student 角色 + offering active 或 completed≤30 天                                                                                                      |
| `can_access_course_version(p_version_id)`       | version          | boolean | admin / 课程编辑 / published 且有可访问 offering                                                                                                       |
| `can_edit_course(p_course_id)`                  | course           | boolean | admin 或课程编辑                                                                                                                                       |
| `can_edit_draft_version(p_version_id)`          | version          | boolean | `is_active_teacher` + `can_edit_course` + version 为 draft                                                                                             |
| `is_lesson_open(p_offering_id, p_lesson_id)`    | offering, lesson | boolean | admin / 课程编辑 / teacher / student 且可用时间已到 + 前置已满足                                                                                       |
| `is_task_open(p_offering_id, p_task_id)`        | offering, task   | boolean | admin / teacher / 课程编辑 / student 且可用时间已到                                                                                                    |
| `can_submit_task(p_offering_id, p_task_id)`     | offering, task   | boolean | student + offering active + class active + kind=notebook + `is_task_open` + 未过截止 + 环境 active + 有达标节点（`20261129135634` 重定义，含安全门槛） |
| `can_read_submission(p_submission_id)`          | submission       | boolean | admin / 学生本人 / 同班 teacher                                                                                                                        |
| `job_limit()`                                   | —                | integer | `runtime_settings.execution.concurrent_job_limit`，clamp 1–8（`security invoker`）                                                                     |
| `running_job_count()`                           | —                | integer | running 的 test_runs + execution_runs + lesson_check_runs 数（共享并发上限，`20261211120000` 起）                                                      |
| `lesson_check_environment_key(p_version_id)`    | version          | text    | 章节检测编程题使用的执行环境：该版本第一个 Notebook 实训的 `environment_key`，否则最新 active 环境                                                     |
| `task_requires_hidden_isolation(p_test_config)` | jsonb            | boolean | mode=pytest 且有 hidden 用例（`immutable` / `security invoker`）                                                                                       |

## public.* 函数 —— 学生侧（授予 `authenticated`）

### `get_my_profile()`

- **返回**：`table(user_id, username, display_name, role, status, must_change_password)`
- **校验**：`has_live_auth_session()`
- **用途**：登录后取当前用户档案；三端 `*-session.ts` 与 `loginAction` 都调它。
- **注意**：不校验角色——角色匹配由 Server Action 做（`role !== "student"` → signOut + wrongRole）。

### `get_lesson_content(p_offering_id, p_lesson_id)`

- **返回**：`text`（`content_markdown`）
- **校验**：`is_active_user` + `is_lesson_open`
- **用途**：学生读课时正文（`content_markdown` 对 authenticated 无 SELECT grant，唯一读路径）。

### `get_task_content(p_offering_id, p_task_id)`

- **返回**：`table(instructions_markdown, notebook_template, environment_key)`
- **校验**：`is_active_user` + `is_task_open`
- **用途**：学生读任务说明 + notebook 模板 + 环境 key（用于本地保存与运行）。`notebook_template` / `instructions_markdown` 对 authenticated 无 grant。

### `get_offering_lesson_access(p_offering_id)`

- **返回**：`table(lesson_id, slug, title, position_index, required, is_open, opens_at, prerequisites_remaining)`
- **校验**：`is_active_user` + `can_access_offering`
- **用途**：课程目录页列出所有课时及其开放状态、剩余前置数。teacher/admin `prerequisites_remaining` 恒 0。

### `get_offering_task_access(p_offering_id)`

- **返回**：`table(task_id, slug, title, kind, required, position_index, is_open, opens_at, due_at)`
- **校验**：`is_active_user` + `can_access_offering`
- **用途**：列出任务及开放/截止时间。

### `submit_lesson_check(p_check_id, p_offering_id, p_answers, p_run_id default null)`

- **返回**：`jsonb` —— `{ attemptId, score, passed }`
- **校验**：`is_active_user` + `can_run_offering` + check 属于 active offering 的 published version 的 lesson 且 `is_lesson_open`；`p_answers` 必须是 object、≤10 MiB、键数 ≤100 且键必须属于该检测
- **编程题**：含 `kind='python'` 的题时必须提供 `p_run_id`
    - run 必须属于本人 + 当前 offering + 当前 check，且状态 ∈ completed/timeout/resource_limit
    - 提交的每道编程题答案必须与入队时**逐字一致**（防止复用旧运行结果）
    - completed 时读取 `result -> questions -> <id> ->> score`（0–100）；timeout/resource_limit 时编程题按 0 分结案
    - 得分 = `round(points * score / 100, 2)`
- **客观题**：`single_choice`/`boolean` → 答案等于 `correct_answer`；`multiple_choice` → 排序后数组相等
- **总分**：`score = round((客观题得分 + 编程题得分)/检测总分*100, 2)`，`passed = score >= passing_score`
- **副作用**：插 `lesson_check_attempts`（含代码答案）；`passed` 则 upsert `learning_records.completed_at`
- **前端**：先调 `requestCheckRunAction` 入队、轮询 `readCheckRunStatusAction`，终态后调用 `submitCheckAction` 提交

## public.* 函数 —— 教师侧（授予 `authenticated`）

所有 `teacher_*` 均以 `if (select auth.uid()) is null or not private.is_active_teacher() ... raise 42501` 开头；写操作再 `can_edit_draft_version` / `has_class_role`。

### `teacher_create_course(p_slug, p_title, p_summary='')`

- **返回**：`uuid`（新 course id）
- **副作用**：建 `courses`（draft）+ `course_editors`（owner）+ 初始 `course_versions`（draft, version_number=1）；审计 `course_created`
- **校验**：slug `^[a-z0-9-]{2,100}$`、title 1–180、summary ≤4000

### `teacher_save_course(p_course_id, p_title, p_slug, p_summary, p_version_title, p_description)`

- **返回**：`void`
- **校验**：`can_edit_course` + **course 必须为 draft**（`55000`）+ 存在 draft version
- **副作用**：更新 `courses` + draft `course_versions` 的 title/description

### `teacher_create_course_version(p_course_id, p_title, p_description='')`

- **返回**：`uuid`（新 version id）
- **校验**：`can_edit_course` + **course 必须为 published**（`55000`）+ 无 draft/in_review version（`55000`）
- **副作用**：从最新 published version **深拷贝** lessons + lesson_checks + assessment_questions + tasks（含 test_config/rubric）→ 新 draft version（version_number+1）

### `teacher_save_course_version(p_version_id, p_title, p_description)`

- **返回**：`void`；校验 `can_edit_draft_version`

### `teacher_save_lesson(p_version_id, p_lesson_id, p_slug, p_title, p_content_markdown, p_position, p_required, p_available_from=null)`

- **返回**：`uuid`（lesson id）
- **校验**：`can_edit_draft_version`；slug `^[a-z0-9-]{2,100}$`、title 1–180、content ≤250000、position ≥0
- **副作用**：`p_lesson_id` 为 null 则 INSERT，否则 UPDATE（必须属于该 version）；审计 `lesson_saved`

### `teacher_save_lesson_check(p_version_id, p_lesson_id, p_check_title, p_passing_score, p_questions)`

- **返回**：`uuid`（check id）
- **校验**：`can_edit_draft_version` + lesson 属于 version；check_title 1–180、passing_score 0–100、questions array 1–100
- **题目校验**：
    - kind ∈ `single_choice`/`multiple_choice`/`boolean`/`python`、prompt ≤10000、points >0
    - `python`：options 必须空数组、`test_config.mode` ∈ `io`/`pytest`、`tests` array，每 case 校验 name/stdin/expected/visibility；`test_config` ≤256 KiB
    - 客观题：options 2–12、`correctAnswer` 必填、boolean 题 answer 为 boolean、multiple_choice 为 array
- **副作用**：upsert `lesson_checks`（`on conflict lesson_id`）→ **删旧 questions** → 逐条插 `assessment_questions`；审计

### `teacher_save_task(p_version_id, p_task_id, p_slug, p_title, p_instructions_markdown, p_required, p_position, p_environment_key, p_notebook_template, p_test_config, p_grading_rubric, p_available_from, p_due_at, p_auto_test_weight, p_manual_weight, p_passing_score, p_minimum_auto_score=null, p_minimum_manual_score=null)`

- **返回**：`uuid`（task id）
- **校验**（摘要）：slug、title 1–180、instructions ≤100000、position ≥0、`environment_key` `^[a-z0-9._-]{2,100}$`（**不校验存在性**，fail-closed 在执行时）、notebook_template 为 object、test_config mode ∈ io/pytest + tests 1–100、grading_rubric criteria 1–20（id `^[a-z0-9_-]{2,60}$`、label 1–120、max_score >0、criteria max_score 之和 = **100**）、`auto_test_weight + manual_weight = 100`、passing_score 0–100、minimum_* 0–100、due ≥ available_from
- **notebook_template**：nbformat 4.5、≤10 MiB（在 `teacher_save_task` 体内校验）
- **test_config**：每 case ≤1 MiB、总 ≤1 MiB、io case 有 stdin/expected、pytest case 有 source
- **副作用**：null task_id → INSERT，否则 UPDATE；审计

### `teacher_save_offering_rules(p_offering_id, p_lesson_rules, p_task_rules)`

- **返回**：`void`
- **校验**：`has_class_role(class_id, 'teacher')` + offering active；rules 为 array，长度 ≤500
- **副作用**：逐条 upsert `offering_lesson_rules` / `offering_task_rules`（`on conflict` 更新 override）；校验 due ≥ open；审计 `offering_rules_saved`

### `teacher_create_offering(p_class_id, p_version_id, p_name, p_timezone)`

- **返回**：`uuid`（offering id）
- **校验**：`has_class_role(class_id, 'teacher')`；name 1–180、timezone 必须在 `pg_timezone_names`；version 必须 published 且 course published（`55000`）
- **副作用**：插 `class_course_offerings`；审计 `course_assigned_to_class`

### `teacher_submit_course_for_review(p_course_id)`

- **返回**：`void`
- **校验**：`can_edit_course`；存在 draft version（`55000`）
- **审核门槛**：≥1 required lesson、每个 required lesson 有 check、≥1 required task（否则 `22023`）
- **副作用**：version `draft` → `in_review`；插 `course_review_events`（submitted）；审计 `course_submitted_for_review`

### `teacher_get_course_detail(p_course_id)`

- **返回**：`jsonb` —— course + 最新 version + lessons（含 content_markdown）+ 每 lesson 的 check（含 questions 的 correct_answer/test_config）+ tasks
- **校验**：`is_active_teacher` + `can_edit_course`
- **用途**：教师课程编辑页一次取全量草稿（含答案/测试源，因为教师需编辑）

### `teacher_list_course_versions(p_course_id)`

- **返回**：`table(id, version_number, status, title, description, created_at, published_at)`，按版本号倒序
- **校验**：`is_active_teacher` + `can_edit_course`
- **用途**：教师端版本选择器；仅返回该课程的版本，不改变当前版本或课程状态

### `teacher_get_course_version_detail(p_course_id, p_version_id)`

- **返回**：与 `teacher_get_course_detail` 相同的 JSON 结构，但读取指定版本的章节、检测、实训和版本说明
- **校验**：`is_active_teacher` + `can_edit_course(p_course_id)`；版本必须属于该课程，不存在或跨课程传入均返回 `P0002`
- **安全**：与现有教师详情一致，包含答案和隐藏测试，仅授予 `authenticated` 执行并在函数体中校验教师课程权限
- **用途**：历史版本或当前草稿的只读预览；无写操作，不提供 Diff

### `teacher_list_assignable_versions()`

- **返回**：`table(id, course_id, title, version_number, course_title)`
- **校验**：`is_active_teacher`
- **用途**：教师建 offering 时选 published version

### `teacher_get_submission_task(p_submission_id)`

- **返回**：`table(title, instructions_markdown, grading_rubric, auto_test_weight, manual_weight, passing_score)`
- **校验**：`is_active_teacher`（隐含，`security definer`）
- **用途**：批改页取任务元信息（`can_read_submission` 由 RLS 保证 submission 可见）

### `teacher_grade_submission(p_submission_id, p_rubric, p_manual_score, p_feedback, p_decision, p_reason=null)`

- **返回**：`table(feedback_id, total_score, final_decision)`
- **校验**：`is_active_teacher`；rubric object ≤32 KiB、manual_score 0–100、feedback ≤10000、decision ∈ needs_revision/passed
- **业务**：`needs_revision` 必须有 reason；**改已有 grade 也必须有 reason**（`22023`）
- **副作用**：算 `total_score = auto_score*auto_weight + manual_score*manual_weight`（100 分制）、插 `grade_feedback`、更新 `submission_snapshots.status`（passed → completed；needs_revision → 保持/回 queued 供重交）、审计
- **前端**：`gradeSubmissionAction` → `revalidatePath(/grading, /grading/{id})`

## public.* 函数 —— 管理员侧（授予 `authenticated`）

所有 `admin_*` 以 `if (select auth.uid()) is null or not private.is_active_admin() ... raise 42501` 开头；多数要求 `reason`（非空），并禁止操作自己。

### 账号与班级

| 函数                                                                    | 参数 | 返回    | 要点                                                                                                                                             |
| ----------------------------------------------------------------------- | ---- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `admin_create_profile(p_user_id, p_username, p_display_name, p_role)`   | —    | void    | role ∈ student/teacher（**不能建 admin**）；username `^[a-z0-9._-]{3,40}$`；display_name 1–80；校验 auth.users 存在                              |
| `admin_create_class(p_name, p_timezone)`                                | —    | uuid    | name 1–120、timezone 合法；审计 `class_created`                                                                                                  |
| `admin_set_class_teacher(p_class_id, p_teacher_id, p_assign, p_reason)` | —    | void    | reason 必填；assign 时校验 teacher active；审计 `class_teacher_assigned/removed`                                                                 |
| `admin_set_class_member(p_class_id, p_student_id, p_assign, p_reason)`  | —    | void    | reason 必填；assign 时校验 student active；审计 `class_student_assigned/removed`                                                                 |
| `admin_set_user_status(p_user_id, p_status, p_reason)`                  | —    | integer | **不能禁用自己**；**不能修改其他管理员状态**（管理员之间只能重置密码）；reason 必填；保留至少一名启用管理员；更新 profile + **删 auth.sessions**；审计 `account_disabled/enabled` |
| `admin_mark_password_reset(p_user_id, p_reason)`                        | —    | integer | reason 必填；置 `must_change_password=true`；审计 `password_reset`（**不重设密码本身**，密码由 Server Action 用 `auth.admin.updateUserById` 设） |
| `admin_revoke_user_sessions(p_user_id)`                                 | —    | integer | **不能撤销自己**；删 auth.sessions；返回删除数                                                                                                   |

### 课程审核与治理

| 函数                                                           | 参数                         | 返回 | 要点                                                                                                                                                                |
| -------------------------------------------------------------- | ---------------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `admin_review_course(p_version_id, p_action, p_reason=null)`   | action ∈ approve/return      | void | return 必须有 reason；approve → version `published` + course `published` + `published_at=now()`；return → version 回 `draft`；插 `course_review_events`；审计       |
| `admin_set_course_status(p_course_id, p_status, p_reason)`     | status ∈ published/withdrawn | void | reason 必填；课程须已 published/withdrawn；withdrawn 时取消进行中作业；审计 `course_withdrawn/republished`                                                          |
| `admin_set_offering_status(p_offering_id, p_status, p_reason)` | status ∈ active/disabled     | void | reason 必填；**disabled 时取消该 offering 所有 running test_runs**（`system_failure` + `offering_emergency_disabled`）+ 撤销租约；审计 `offering_disabled/restored` |

### 运行时

| 函数                                                                                                                           | 参数 | 返回 | 要点                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------ | ---- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `admin_upsert_environment(p_environment_key, p_display_name, p_category, p_python_version, p_image_digest, p_dependency_lock)` | —    | void | category ∈ python_basic/data_analysis；python_version `^[0-9.]+$`；image_digest `^sha256:[0-9a-f]{64}$`；upsert `managed_environments`                                                |
| `admin_update_runtime_setting(p_setting_key, p_setting_value, p_reason)`                                                       | —    | void | key 不能含 `secret/token/password/credential/private_key/service_role/api_key`（大小写不敏感）；value 文本不能含这些关键词作为 JSON key；reason 必填；upsert `runtime_settings`；审计 |
| `admin_set_environment_status(p_environment_key, p_status, p_reason)`                                                          | —    | void | status ∈ active/unverified/retired；reason 1–2000；激活要求已固定 `sha256:` 镜像摘要；写 `retired_at`；审计 `managed_environment_status_changed`（`20261211140000`）                  |

## public.* 函数 —— 执行器 / 服务端（授予 `service_role`）

这些函数体内 `if coalesce(auth.role(), '') <> 'service_role' then raise 42501`——**只能由 `apps/api`（service 客户端）或执行器调**，Web 应用/浏览器客户端调必失败。

### `server_request_notebook_run(p_student_id, p_offering_id, p_task_id, p_idempotency_key, p_document, p_cell_index)`

- **返回**：`uuid`（run id）
- **校验**：document object ≤10 MiB、cell_index null 或 0–1000
- **业务**：联表校验 student active + membership + offering active + class active + task notebook + environment_key + 时间窗；环境须 active（`55000`）；有达标节点（cpu≥4/mem≥7680/disk≥24576/security_attested/seccomp/rootless/...）
- **并发**：`running_job_count() < job_limit()`（≤8）；**同一学生最多 2 个进行中 run**
- **副作用**：插 `execution_runs`（queued）
- **API**：`POST /v1/student/notebook/run` → service 客户端 `rpc(...)`；`55000` → `unavailable`

### `server_submit_notebook_snapshot(p_student_id, p_offering_id, p_task_id, p_idempotency_key, p_document_snapshot)`

- **返回**：`uuid`（submission id）
- **校验**：同上联表 + document ≤10 MiB
- **特殊（pytest 暂停）**：若 task 的 `test_config` 经 `task_requires_hidden_isolation` 为 true（pytest + hidden 用例）→ `raise 'pytest tasks are paused' using errcode='55000'`（`20261129163559`）
- **幂等**：同 `(student_id, task_id, idempotency_key)` 已存在时直接返回其 submission id，不重置状态
- **覆盖（`20261219190000`）**：同一学生同一任务若已有**未批改**（无 `grade_feedback`）且已终态（`completed`/`system_failure`）的提交，则原地覆盖该行：替换 `document_snapshot`、复位 `status='queued'`、刷新 `created_at`，并删除旧稿件的 `test_runs`；submission id 不变，教师批改链接保持有效。同一学生同一任务的多个历史未批改副本会一并清理。已存在 `grade_feedback` 的提交是不可变历史，再次提交会新建快照
- **并发**：按 `(student_id, task_id)` 取事务级 advisory lock；提交进行中（`queued`/`running`）时插入触发部分唯一索引 `23505`
- **副作用**：插 `submission_snapshots`（queued）或覆盖未批改快照；`test_runs` 由 worker claim 时创建
- **API**：`POST /v1/student/notebook/submit` → service 客户端 `rpc(...)`；`23505`（唯一冲突）→ `pending`

### `server_request_lesson_check_run(p_student_id, p_offering_id, p_check_id, p_idempotency_key, p_answers)`

- **返回**：`uuid`（check run id）
- **校验**：`p_answers` object 且 1–5 个键、每个值是 ≤512 KiB 字符串；联表校验 student active + membership + offering active + class active + published version + `is_lesson_open`
- **业务**：提交的题目必须与该检测的 python 题**完全一致**；每道 python 题都要有合法 `test_config`（mode io/pytest + tests 1–100）；pytest + hidden 用例仍需节点 `hidden_test_isolation_verified`
- **环境**：`private.lesson_check_environment_key(version_id)`；环境须 active；有达标节点（cpu≥4/mem≥7680/disk≥24576/security_attested/seccomp/rootless/...）
- **并发**：`running_job_count() < job_limit()`；同一学生最多 2 个进行中 check run
- **副作用**：插 `lesson_check_runs`（queued，幂等键去重）
- **API**：`POST /v1/student/lesson-check/run`；`55000` → `unavailable`

### `executor_heartbeat_node(p_node_key, p_display_name, p_cpu_capacity, p_memory_capacity_mib, p_disk_capacity_mib)`

- **返回**：void
- **校验**：node_key `^[a-z0-9._-]{2,100}$`、display_name 1–160、容量 ≥0
- **副作用**：upsert `execution_nodes`（status=healthy, last_heartbeat_at=now）；**不修改安全字段**
- **频率**：worker 每 ~30s

### `executor_attest_node(p_node_key, p_seccomp_profile_digest, p_checks)`

- **返回**：void
- **校验**：seccomp `^sha256:[0-9a-f]{64}$`；`p_checks` 为 object，必含 keys `rootless_runtime`/`network_isolation`/`read_only_root`/`no_host_mounts`/`resource_limits`/`seccomp_enforced`（全为 boolean）
- **副作用**：更新 `execution_nodes` 的全部安全字段 + `last_security_check_at=now()`；`security_attested = 所有 required check 为 true 且 seccomp 摘要非空`
- **用途**：`services/executor/src/attest.mjs` 启动时/定期跑

### `executor_claim_next_test(p_node_key)`

- **返回**：`table(test_run_id, submission_id, attempt, student_id, offering_id, task_id, environment_key, document_snapshot, test_config, environment_category, environment_image_digest)` 或空
- **并发**：`pg_advisory_xact_lock` 串行化；先回收过期租约（running 超 lease → system_failure）；worker 优先 tests，其次 checks，最后 runs
- **校验**：`running_job_count() < job_limit()`；pytest+hidden 任务跳过（`task_requires_hidden_isolation`）
- **副作用**：test_run → running + 设 lease_expires_at（5 分钟）+ 增 node.active_tests
- **定义迁移**：最终态在 `20261129163559`（pause pytest）

### `executor_claim_next_check(p_node_key)`

- **返回**：`table(check_run_id, student_id, offering_id, check_id, environment_key, answers, questions, environment_image_digest)` 或空
- **逻辑**：与 test/run 队列共享 `pg_advisory_xact_lock` 与并发上限；先回收过期租约；分值按 test 沙箱计（`node.active_tests` +0.5 CPU / +512 MiB）；lease 25 分钟
- **返回的 `questions`**：`[{id, points, test_config}]`（仅 python 题，按 position 排序）；隐藏用例不会离开数据库
- **定义迁移**：`20261211120000`

### `executor_claim_next_run(p_node_key)`

- **返回**：`table(run_id, student_id, offering_id, task_id, environment_key, document, cell_index, environment_image_digest)` 或空
- **逻辑**：同上但 runs 队列；lease 60s；增 node.active_runs
- **定义迁移**：`20261129143251`

### `executor_finish_test(p_node_key, p_test_run_id, p_status, p_score, p_public_result)`

- **返回**：`submission_status`（更新后的 submission 状态）
- **校验**：status ∈ passed/failed/timeout/resource_limit/system_failure；`public_result` object ≤64 KiB；**不能含隐藏用例的输入/期望/pytest 源**（只允许 `public_tests:[{name,passed}]`）
- **副作用**：test_run → 终态 + score + public_result；减 node.active_tests；按 `auto_test_weight` 算 auto_score；更新 submission.status（passed → completed；否则保持供重试）；插 `grade_feedback`（自动评分）

### `executor_finish_run(p_node_key, p_run_id, p_status, p_result)`

- **返回**：void
- **校验**：status ∈ completed/failed/timeout/resource_limit/system_failure；result object ≤64 KiB
    - failure：`{reason}` reason ∈ `test_time_limit/output_limit/container_memory_limit/container_cleanup_failed/worker_shutdown/runner_process_failed/sandbox_start_failed/invalid_runner_result/run_time_limit/verified_image_unavailable/worker_lease_expired`
    - completed/failed：`{outputs:[{index,stdout,stderr,failed}]}` ≤100 项，index 0–1000 整数
- **副作用**：run → 终态；减 node.active_runs
- **定义迁移**：`20261129143617`

### `executor_finish_check(p_node_key, p_check_run_id, p_status, p_result)`

- **返回**：void
- **校验**：status ∈ completed/timeout/resource_limit/system_failure；result object ≤64 KiB，且文本不能含隐藏配置关键词
    - completed：`{questions: {<id>: {score, public_tests:[{name,passed}]}}}`，题目集合必须等于该检测的 python 题，score 0–100
    - failure：`{reason}` reason ∈ `test_time_limit/output_limit/container_memory_limit/container_cleanup_failed/worker_shutdown/runner_process_failed/sandbox_start_failed/invalid_runner_result/verified_image_unavailable/worker_lease_expired`
- **副作用**：check run → 终态；减 node.active_tests
- **定义迁移**：`20261211120000`

### `executor_run_lease_active(p_node_key, p_run_id)` / `executor_test_lease_active(p_node_key, p_test_run_id)`

- **返回**：boolean
- **用途**：worker 轮询租约是否仍有效（`status=running` 且 `lease_expires_at > now` 且 node_key 匹配）；管理员紧急停用 offering 时撤销租约 → worker 检测到后杀容器
- `executor_check_lease_active(p_node_key, p_check_run_id)` 提供同样的检查题运行租约轮询

## 跨应用 RPC 使用矩阵

| RPC                                                               | student                            | teacher          | moderator        | executor           |
| ----------------------------------------------------------------- | ---------------------------------- | ---------------- | ---------------- | ------------------ |
| `get_my_profile`                                                  | ✅ session/login                   | ✅ session/login | ✅ session/login | —                  |
| `get_lesson_content` / `get_task_content`                         | ✅ 课时/任务页                     | —                | —                | —                  |
| `get_offering_lesson_access` / `get_offering_task_access`         | ✅ 目录页                          | ✅ 班级页        | —                | —                  |
| `submit_lesson_check`                                             | ✅ 测验                            | —                | —                | —                  |
| `requestLessonCheckRun` → `server_request_lesson_check_run`       | ✅（经 `apps/api` service 客户端） | —                | —                | —                  |
| `teacher_*`（create/save/submit/grade/list/get）                  | —                                  | ✅               | —                | —                  |
| `admin_*`（create/set/review/upsert/update）                      | —                                  | —                | ✅               | —                  |
| `server_request_notebook_run` / `server_submit_notebook_snapshot` | ✅（经 `apps/api` service 客户端） | —                | —                | —                  |
| `executor_*`（test/run/check 队列）                               | —                                  | —                | —                | ✅（service_role） |
