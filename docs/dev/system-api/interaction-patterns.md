# 端到端交互模式

本文用时序串起各层，说明一次操作如何从浏览器走到 Postgres 再回来。每节标注涉及的客户端类型与 RPC。

## 登录

```text
浏览器 ──form POST──▶ Next.js loginAction(student)
  └─ createClient()（SSR，带 cookie）
     ├─ auth.signInWithPassword({email:"${username}@app.zentrix", password})
     │    └─ GoTrue 验证 → 返回 session → Web 写 httpOnly cookie（zentrix.session）
     ├─ rpc("get_my_profile")
     │    └─ private.has_live_auth_session() → profiles 行
     ├─ 校验 profile.user_id === user.id && status==='active'
     ├─ role !== 'student' → auth.signOut() → return {errorCode:'wrongRole'}
     └─ must_change_password === true → redirect('/change-password')
                                    else → redirect('/')
```

- GoTrue 成功即写 cookie；但若角色不符，Action 主动 `signOut` 清掉。
- 三端 loginAction 结构相同，仅 role 比较值不同。

## 课时浏览

```text
浏览器 ──GET /courses/{offeringId}/lessons/{slug}──▶ Next.js RSC
  └─ requireStudent()
     └─ createClient() → getClaims() → rpc("get_my_profile") 校验
  └─ from("class_course_offerings").select(...,course_versions(...)).eq("id",offeringId).maybeSingle()
     └─ RLS: offerings_read_authorized → can_access_offering
  └─ rpc("get_offering_lesson_access",{p_offering_id})
     └─ 返回每课 slug/title/position/is_open/opens_at/prerequisites_remaining
  └─ 选中当前 lesson：
     ├─ rpc("get_lesson_content",{p_offering_id, p_lesson_id})
     │    └─ is_lesson_open 校验 → 返回 content_markdown
     └─ storage.from("course-content").list(`course/{versionId}/lesson/{lessonId}`)
          └─ RLS: course_content_read → is_lesson_open → 逐文件 createSignedUrl(...,60)
  └─ 渲染 HTML（含签名 URL）
```

## 章节检测（含编程题）

```text
浏览器 ──点击提交──▶ requestCheckRunAction(offeringId, checkId, pythonAnswers)
  └─ requireStudent()
  └─ api → rpc("server_request_lesson_check_run", {student, offering, check, idempotency, answers})
     └─ 校验 membership / offering active / is_lesson_open
     ├─ 答案必须与该检测的 python 题完全一致；每题必须有合法 test_config
     ├─ 环境：private.lesson_check_environment_key(version)（首个实训环境，否则最新 active 环境）
     ├─ 节点安全门槛 + 共享并发上限 + 每名学生最多 2 个进行中判分
     └─ insert lesson_check_runs(queued) → runId

浏览器 ──setInterval(1500ms)──▶ readCheckRunStatusAction(runId)
  └─ select lesson_check_runs（RLS 仅本人）
  └─ 终态 → {status, questions:[{questionId, score, public_tests}]}

执行器 ──▶ executor_claim_next_check(nodeKey)
  └─ 租约 25 分钟；node.active_tests +1（与自动测试共享 3 个并发子限额）
执行器 ──▶ docker run（kind=test，每题一个沙箱）
  └─ snapshot 只有一个 code 单元；test_config 来自 assessment_questions
执行器 ──▶ executor_finish_check(nodeKey, runId, status, result)
  └─ completed: {"questions":{<id>:{score, public_tests}}}；只保留公开用例

浏览器 ──▶ submitCheckAction(offeringId, checkId, lessonSlug, answers, runId)
  └─ requireStudent()
  └─ rpc("submit_lesson_check",{p_check_id, p_offering_id, p_answers, p_run_id})
     ├─ 含 python 题时：run 必须属于本人/本 offering/本 check，且代码与 run 入队时逐字一致
     ├─ 客观题比对 correct_answer；编程题取 run 的 score，按 points 折算
     ├─ insert lesson_check_attempts；passed → upsert learning_records.completed_at
  └─ revalidatePath(课时页)
```

> 纯客观题检测仍可只传 3 个参数（`p_run_id` 默认 null）；含编程题但缺少已完成 run 会被 `22023` 拒绝。

## Notebook 保存（乐观锁）

学生编辑 notebook 时，前端"保存"按钮触发 `saveNotebookAction`。这是学生**唯一直接写表**的路径。

```text
浏览器 ──useActionState(saveNotebookAction)──▶ saveNotebookAction(offeringId,taskId,document,expectedRevision)
  └─ requireStudent() → {supabase, userId}
  └─ persistNotebook({supabase, studentId:userId, ...})
     ├─ rpc("get_task_content",{p_offering_id, p_task_id})
     │    └─ 返回 {notebook_template, environment_key}
     │    └─ 失败/缺模板/缺 env → 'unavailable'
     ├─ sanitizeNotebook(document, template)
     │    └─ 按模板锁定的可编辑 cell 过滤；不可编辑 cell 用模板值 → 'invalid' if 篡改
     ├─ 10 MiB 字节上限 → 'invalid'
     ├─ from("notebook_workspaces").select("id, revision").eq(...).maybeSingle()
     │    不存在：
     │      expectedRevision !== 0 → 'conflict'
     │      .insert({student_id, offering_id, task_id, document, revision:1})
     │        23505 → 'conflict'（并发首建）
     │    存在：
     │      existing.revision !== expectedRevision → 'conflict'
     │      .update({document, revision:expectedRevision+1, updated_at})
     │        .eq("id", existing.id).eq("revision", expectedRevision)
     │        23505 / 0 rows → 'conflict'
     └─ return {status:'saved', revision, document, environmentKey}
  └─ return {status, revision}
```

- RLS：`notebook_insert_owner` / `notebook_update_owner` 校验 `student_id=auth.uid()` + `can_run_offering` + `is_task_open` + kind=notebook。
- 前端收到 `conflict` → 提示刷新拉最新 revision（`refreshDraft`）。
- 保存与运行/提交解耦：保存只写 `notebook_workspaces`，不触发执行。

## 代码运行

```text
浏览器 ──"运行"──▶ requestRunAction
  └─ requireStudent()
  └─ persistNotebook(...)   ← 先保存最新文档
  └─ isExecutionAvailable()
     └─ apps/api serviceClient()
        └─ from("managed_environments").select(status).eq("environment_key",envKey).single() → status='active'
        └─ from("execution_nodes").select(...).eq("status","healthy")
             └─ 心跳≤90s + 安全全 true + cpu≥4/mem≥7680/disk≥24576
     └─ false → return {errorCode:'unavailable'}
  └─ POST /v1/student/notebook/run → apps/api serviceClient().rpc("server_request_notebook_run",{
        p_student_id:userId, p_offering_id, p_task_id,
        p_idempotency_key:randomUUID(), p_document, p_cell_index})
     └─ auth.role()='service_role' 校验
     └─ 联表校验（membership/offering active/class active/task notebook/时间窗/env active）
     └─ 有达标节点？ → 55000 if not
     └─ running_job_count() < job_limit()？ → 55000 if not
     └─ 同学生 ≤2 进行中 run？ → 55000 if not
     └─ insert execution_runs(queued) → return run_id
  └─ return {status:'queued', runId, revision}

浏览器 ──setInterval(1200ms)──▶ readRunStatusAction(runId)
  └─ requireStudent()
  └─ from("execution_runs").select("status, result").eq("id",runId).maybeSingle()
  └─ RLS: execution_runs_read_owner (student_id=auth.uid())
  └─ 终态(completed/failed/timeout/...) → 停轮询，渲染 result.outputs
```

## 作业提交与自动评分

```text
浏览器 ──"提交"──▶ submitNotebookAction
  └─ requireStudent()
  └─ 查 submission_snapshots 是否 queued/running → 有 → return {status:'pending'}
  └─ persistNotebook(...)
  └─ isExecutionAvailable() → false → 'unavailable'
  └─ POST /v1/student/notebook/submit → apps/api serviceClient().rpc("server_submit_notebook_snapshot",{
        p_student_id, p_offering_id, p_task_id,
        p_idempotency_key:randomUUID(), p_document_snapshot})
     └─ pytest + hidden？ → raise 55000 'pytest tasks are paused' → 'unavailable'
     └─ 已有未批改且已终态的提交？ → 原地覆盖（换文档、复位 queued、删旧 test_runs，id 不变）
     └─ 否则 insert submission_snapshots(queued)
     └─ return submission_id
  └─ return {status:'queued'}；revalidatePath(任务页)

  ── 执行器侧（异步）──
执行器 ──▶ executor_claim_next_test(nodeKey)
  └─ pg_advisory_xact_lock；回收过期租约；tests 优先
  └─ running_job_count() < job_limit()；跳过 pytest+hidden
  └─ test_run → running + lease_expires_at(+5min) + node.active_tests++
  └─ return {test_run_id, document_snapshot, test_config, environment_*}
执行器 ──▶ docker run（沙箱，kind=test）
  └─ stdout: {status, score, public_result:{public_tests:[{name,passed}]}}
执行器 ──▶ executor_finish_test(nodeKey, test_run_id, status, score, public_result)
  └─ 校验 public_result 不含隐藏字段
  └─ test_run → 终态；node.active_tests--
  └─ auto_score = score * auto_test_weight / 100
  └─ submission.status: passed → completed；否则保持供重试
  └─ insert grade_feedback（自动评分，decision 由后续 manual 决定）
  └─ return submission_status

  ── 学生侧轮询 ──
浏览器 ──setInterval(3000ms)──▶ router.refresh()
  └─ RSC 重查 submission_snapshots.status → 终态后停止
```

## 教师批改

```text
浏览器 ──form──▶ gradeSubmissionAction
  └─ requireTeacher()
  └─ rpc("teacher_grade_submission",{p_submission_id, p_rubric, p_manual_score, p_feedback, p_decision, p_reason})
     └─ is_active_teacher
     ├─ needs_revision 必须有 reason；改已有 grade 也必须有 reason → 22023
     ├─ total_score = auto_score*auto_weight + manual_score*manual_weight（100 分制）
     ├─ insert grade_feedback
     ├─ decision=passed → submission.status=completed
     └─ decision=needs_revision → submission 回可重交
  └─ revalidatePath(/grading, /grading/{id})
```

## 课程作者全链

```text
教师 createCourseAction → teacher_create_course（course draft + v1 draft + editor owner）
教师 saveCourseAction / saveLessonAction / saveLessonCheckAction / saveTaskAction
  → teacher_save_*（均校验 can_edit_draft_version）
教师 submitCourseAction → teacher_submit_course_for_review
  └─ 审核门槛：≥1 required lesson（各含 check）+ ≥1 required task
  └─ version draft → in_review + course_review_events(submitted)

管理员 reviewCourseAction(action:'approve') → admin_review_course
  └─ version → published + course → published + published_at=now()
  └─ course_review_events(approved)

教师 teacher_create_course_version（从已发布 version 深拷贝 → 新 draft v(n+1)）
  → 回到编辑循环
```

## 管理员紧急停用 offering

```text
管理员 setOfferingStatusAction(offeringId, 'disabled', reason)
  └─ requireAdmin()
  └─ rpc("admin_set_offering_status",{p_offering_id, p_status:'disabled', p_reason})
     └─ offering.status='disabled'
     └─ 该 offering 所有 running test_runs → system_failure + 'offering_emergency_disabled'
     └─ 撤销租约（lease_expires_at = now）
     └─ 审计 offering_disabled

  ── 执行器侧 ──
执行器 在长作业中轮询 executor_test_lease_active(nodeKey, test_run_id)
  └─ 租约失效 → 杀容器 → executor_finish_test(..., 'system_failure', {reason:'worker_lease_expired'})
```

## 账号创建与 CSV 导入

控制台「账号 → 添加新用户」是一个可编辑表格：支持逐行填写、添加/删除行，右上角「导入 CSV」会把 CSV 内容载入表格（调用 `POST /v1/admin/accounts/csv/preview` 校验），编辑完成后点「创建用户」把表格生成 CSV 并调用 `POST /v1/admin/accounts/csv/import`。CSV 列：`username, display_name, role, organization_id, account_mode, email`；`account_mode=open` 时 `email` 必填且为真实邮箱，`unified` 时自动使用 `username@app.zentrix`；组织管理员必须指定组织。两步共用 `createAccount`：`auth.admin.createUser` 建 auth 用户（开放账户用真实邮箱）、`admin_create_profile` 建 profile（带 `p_email`，开放账户写入登录邮箱与默认联系邮箱），profile 失败时回滚删除 auth 用户；`admin_create_profile` 在同一事务内写入组织成员关系，管理员同时设为 `is_manager`。接口也保留单个创建端点 `POST /v1/admin/users`。

```text
管理员表格导入：导入 CSV → previewAccountCsvAction → 编辑表格 → 创建用户 → importAccountCsvAction
  └─ POST /v1/admin/accounts/csv/import
       └─ normalizeCsv → markExisting → importAccounts

管理员 previewAccountCsvAction(csvText)
  └─ requireAdmin()
  └─ csv-parse 解析（≤200 行，≤2MiB）
  └─ 逐行校验 account_mode/username/display_name/email/role/organization_id；去重
  └─ admin.from("profiles").select("username").in(...) 标记已存在
  └─ admin.from("organizations").select("id").in(...) 标记组织不存在
  └─ return {rows: [{rowNumber, username, displayName, role, organizationId, error|null}]}

管理员 importAccountCsvAction(csvText)
  └─ 逐行（无 error 的）：
     ├─ admin.auth.admin.createUser({email:`${username}@app.zentrix`, password:random24, email_confirm:true})
     │    失败 → 记 error，跳过
     ├─ supabase.rpc("admin_create_profile",{p_user_id, p_username, p_display_name, p_role, p_organization_id, p_email})
     │    失败 → admin.auth.admin.deleteUser(userId) 回滚
     └─ 收集 {username, displayName, role, organizationId, password} 到 credentials
  └─ return {credentials, imported: N}
  └─ revalidatePath(/users, /)
```

> 导入支持 student/teacher/admin；`admin` 行必须带 `organization_id`，组织成员关系在同一 RPC 事务内写入。平台运维（`console`）账号仍只能由 `pnpm setup:seed` 用 `ZENTRIX_SEED_ADMIN_*` 环境变量创建或复用。

## 会话过期与刷新

```text
任意请求 ──▶ createServerApi()（apps/*/lib/api.ts，读 httpOnly cookie zentrix.session）
  └─ expiresAt - 30s 未过期 → 直接用本会话的 access token
  └─ 过期但 refresh token 有效 → POST /v1/auth/refresh → 新 {accessToken, refreshToken, expiresAt}
       └─ 写回 httpOnly cookie（RSC 渲染期间写失败会被忽略，下一请求再刷新）
Server Action / RSC 任意调用 → createRequestApi().api.*（Bearer access token）
  └─ 401 → onUnauthorized → 再刷新一次并重试
```

- refresh token 失效 → `/v1/auth/refresh` 返回 401 → `require*()` 清 cookie 并 redirect `/login`。
- `admin_set_user_status(disabled)` / `admin_revoke_user_sessions` 删 `auth.sessions` → 下次请求 refresh 失效 → 强制登出。

## 错误传播总结

| 层            | 错误                  | 表现                                                                                           |
| ------------- | --------------------- | ---------------------------------------------------------------------------------------------- |
| Postgres RPC  | `42501`               | 权限/角色/资源不可用 → Action `{error:true}` 或 `{errorCode:'invalid'}`                        |
| Postgres RPC  | `22023`               | 入参/业务校验失败 → Action `{error:true}`                                                      |
| Postgres RPC  | `55000`               | 前置条件（无草稿/环境未 active/无节点/并发满/pytest 暂停）→ Action `{errorCode:'unavailable'}` |
| Postgres RPC  | `23505`               | 唯一冲突 → Action `{errorCode:'pending'}`（提交）或 `{status:'conflict'}`（notebook）          |
| Postgres RPC  | `P0002`               | 实体不存在 → Action `{error:true}`                                                             |
| Supabase Auth | `invalid_credentials` | `signInWithPassword` 失败 → `{errorCode:'invalid'}`                                            |
| 执行器沙箱    | timeout/oom           | `executor_finish_*` 存 `timeout`/`resource_limit` → 前端轮询读到终态                           |
| 执行器租约    | 被撤销                | `executor_finish_*` 收 `55000` → 静默不重试                                                    |
