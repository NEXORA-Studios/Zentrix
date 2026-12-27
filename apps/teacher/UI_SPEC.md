# UI_SPEC — 教师工作台（apps/teacher）

> 状态：**UI 层已整体删除**，服务端逻辑（`app/actions/*`、`lib/*`、`proxy.ts`）保留。
> 本文件记录删除前的页面清单、每页内容与职责，作为重做 UI 的输入。
> 想找回原始 JSX 实现：`git show 4eb1454:apps/teacher/app/page.tsx`（4eb1454 是删除前最后一个完整 UI 版本）。

---

## 1. 应用概览

| 项        | 值                                                                   |
| --------- | -------------------------------------------------------------------- |
| 包名      | `@zentrix/app-teacher`                                               |
| 角色      | 教师（teacher）                                                      |
| 开发端口  | 8402（`next dev -p 8402`）                                           |
| 语言/框架 | Next.js App Router（RSC）+ React 19 + Supabase                       |
| 样式      | Tailwind v4 + `@zentrix/package-shadcn_ui`（shadcn `base-nova`）                    |
| Markdown  | `react-markdown` + `remark-gfm`（`components/markdown-preview.tsx`） |
| 字体/主题 | `Inter`（`--font-sans`）、`@zentrix/package-app_shell` 的 `ThemeProvider`    |

### 认证与守卫

- `lib/teacher-session.ts` → `requireTeacher({ allowPasswordChange? })`：claim → `get_my_profile()`，要求 `role === "teacher"`、`status === "active"`（否则 `/login?status=wrong-role`；Supabase 不可用 → `/login?status=unavailable`）；`must_change_password` 为真且未允许改密 → `/change-password`。
- `proxy.ts`：刷新 Supabase 会话 Cookie。

### 已保留的服务端能力

| 文件                      | 导出                                                                                                                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/actions/auth.ts`     | `loginAction`、`signOutAction`、`changePasswordAction`                                                                                                                                |
| `app/actions/courses.ts`  | `createCourseAction`、`saveCourseAction`、`createCourseVersionAction`、`saveCourseVersionAction`、`saveLessonAction`、`saveLessonCheckAction`、`saveTaskAction`、`submitCourseAction` |
| `app/actions/teaching.ts` | `createOfferingAction`、`saveOfferingRulesAction`、`gradeSubmissionAction`                                                                                                            |

---

## 2. 全局外壳（原 `@zentrix/package-app_shell/WorkspaceShell`，包已删除）

左侧固定侧栏（品牌 / 分组标签 / 5 项导航 / 工作区 + 角色）+ 顶栏「主题 / 语言」切换；移动端（<768px）侧栏折叠为底部 tab 导航。

- 工作区名 `教师工作台`，角色 `教师`。
- 首屏 skip-link；导航项 `min-h-11`。

### 导航项（5 项）

| 顺序 | 标签     | 路由        | 图标（lucide）    |
| ---- | -------- | ----------- | ----------------- |
| 1    | 教学概览 | `/`         | `LayoutDashboard` |
| 2    | 我的课程 | `/courses`  | `BookOpenText`    |
| 3    | 我的班级 | `/classes`  | `GraduationCap`   |
| 4    | 待批改   | `/grading`  | `ClipboardCheck`  |
| 5    | 个人设置 | `/settings` | `Settings2`       |

---

## 3. 路由总表

| 路由                      | 文件（已删除）                        | 守卫                                            | 一句话职责               |
| ------------------------- | ------------------------------------- | ----------------------------------------------- | ------------------------ |
| `/login`                  | `app/login/page.tsx`                  | 无                                              | 教师登录                 |
| `/change-password`        | `app/change-password/page.tsx`        | `requireTeacher({ allowPasswordChange: true })` | 强制修改临时密码         |
| `/`                       | `app/page.tsx`                        | `requireTeacher`                                | 教学概览                 |
| `/courses`                | `app/courses/page.tsx`                | `requireTeacher`                                | 课程列表 + 新建课程      |
| `/courses/[courseId]`     | `app/courses/[courseId]/page.tsx`     | `requireTeacher` + RPC 权限                     | 课程编辑器 / 只读视图    |
| `/classes`                | `app/classes/page.tsx`                | `requireTeacher`                                | 班级、学员进度、开课规则 |
| `/grading`                | `app/grading/page.tsx`                | `requireTeacher`                                | 待批改提交列表           |
| `/grading/[submissionId]` | `app/grading/[submissionId]/page.tsx` | `requireTeacher`                                | 单次提交批改             |
| `/settings`               | `app/settings/page.tsx`               | `requireTeacher`                                | 个人设置                 |

---

## 4. 页面规格

### 4.1 `/login` — 教师登录

- header（Z 品牌 + 主题/语言）+ 左右分栏（`md` 以上）。
- 左侧：`ZENTRIX` / 「清晰掌握教学安排与学员进度。」/「使用管理员分配的教师账号登录。」
- 右侧 `Card`：标题「教师登录」，副标题「使用管理员分配的用户名和密码」+ `LoginForm`。
- 错误：`?status=unavailable` → 「当前无法登录，请稍后重试。」；`?status=wrong-role` → 「此账号不属于教师端。」；action `invalid` → 「用户名或密码不正确。」

### 4.2 `/change-password` — 设置新密码

- 居中单卡：`设置新密码` + 「首次登录需要更改管理员提供的临时密码。」
- 字段：新密码、确认新密码、保存新密码、正在保存；错误：两次不一致 / 少于 8 字符 / 更新失败。

### 4.3 `/` — 教学概览

1. 页头：问候「你好，{name}」+ `教学概览` + 「查看班级进度、近期任务和待处理提交。」
2. 错误 `Alert`（`class_teachers` 查询失败时）。
3. 指标条（3 格）：`授课班级`（当前负责班级）、`班级学员`（来自所授班级）、`待批改`（自动测试已完成）—— 每项带副说明。
4. 两栏（`xl: 1.2fr / 0.8fr`）：
    - `待处理提交`（右上「查看全部 →」到 `/grading`）：`completed` 且无 `grade_feedback` 的提交（最多 8 条）—— 任务标题、`学员 · 班级安排`、提交时间、状态 Badge（自动测试通过 / 等待批改 / 平台故障）；空态「没有待处理的提交。」
        - 下方 `平台故障（不计入成绩）` 子列表（最多 5 条）：任务 · 学员 + 「平台故障，不计入成绩」+「打开提交」链接 `/grading/{id}`。
    - `班级进度`：负责班级列表，每行班级名 + 右箭头链接到 `/classes`；空态「当前没有负责的班级。」

- 数据：`class_teachers`、`class_memberships`、`submission_snapshots`（completed/queued/running/system_failure，最近 40）、`grade_feedback`、`test_runs`、`profiles`、`tasks`。

### 4.4 `/courses` — 我的课程

1. 页头：`我的课程` + 「管理课程草稿、章节、检测与实训配置。」；右侧按钮「创建课程」→ 锚点 `#create-course`。
2. 错误提示：查询失败「数据暂时无法读取，请重试。」；`?error=1`（表单回传）→「保存失败，请重试。」
3. 课程列表行：课程名、`slug · 简介`、状态 Badge（草稿 / 审核中 / 已发布 / 已下架）、「编辑课程 →」链接 `/courses/{id}`；空态「暂无课程」。
4. `创建课程` 区块：表单（`课程名称` 必填 ≤180、`课程标识` 必填 `^[a-z0-9-]{2,100}$` 等宽字体、`课程简介` ≤4000）→ `createCourseAction`。

- 数据：`courses`（按 `updated_at` 倒序）。

### 4.5 `/courses/[courseId]` — 课程详情 / 编辑器

- 数据来源：RPC `teacher_get_course_detail({ p_course_id })`；课程不存在或无权访问 → `notFound()`；读取失败 → 「课程资料暂时无法读取。」
- 结构：
    1. 返回链接「返回」。
    2. 页头（下边框）：`slug · v{版本号}`、`h1` 课程标题、简介、右上状态 Badge。
    3. 状态提示：既不可编辑也不能开新版本 → 「此课程状态下不可编辑。」
    4. **可开新版本时**（已发布 / 已下架）`课程版本` 区块：说明「从已发布版本复制章节、检测、Notebook 模板、测试与评分量规。」+ `CreateVersionForm`（新版本名称，默认 `v{n+1}`、版本变更说明）→ `createCourseVersionAction`。
    5. **可编辑时**（草稿），依次：
        - `课程信息`：`CourseInfoForm`（课程名称 / 标识 / 简介）+ `CourseVersionInfoForm`（版本名称 / 版本说明）→ `saveCourseAction` / `saveCourseVersionAction`。
        - `章节`：每个章节一个可折叠项（标题 + 必修/选修 + 排序 + 开放时间）：
            - `LessonForm`：章节标题、标识、排序、开放时间、Markdown 内容、必修勾选、保存；`预览学员内容` 切换 Markdown 预览 → `saveLessonAction`。
            - `LessonCheckForm`：检测名称、通过分数、可视化题目编辑器（单选、多选、判断、Python 编程题；动态选项、正确答案、IO / pytest 测试用例）→ `saveLessonCheckAction`。题目以 API 所需的 JSON 数组序列化提交。
            - 底部 `新增章节`（`LessonForm` 空表单）；空态「还没有章节。先新增章节，再为必修章节配置检测。」
        - `实训任务`：每个任务一个可折叠项：`TaskForm` —— 实训名称、标识、排序、实训说明、运行环境版本、Notebook 单元可视化编辑（代码 / Markdown、编辑权限与排序）、自动测试用例编辑（IO / pytest、公开 / 隐藏、分值）、评分量规编辑（ID、名称与百分比分值合计 100）、开放时间、截止时间、自动测试权重、教师评分权重、实训通过分数、自动测试最低分（可选）、教师评分最低分（可选）、必修勾选、保存；`预览实训说明` → `saveTaskAction`。空态「还没有 Notebook 实训。」
        - `发布前检查`：三条 checklist（✓/×）—— `包含必修章节`、`每个必修章节都已配置检测`、`包含必修实训任务`；说明「提交后版本将锁定，等待管理员审核。」+ `SubmitReviewForm`「提交审核」→ `submitCourseAction`。
    6. **不可编辑时**：只读两栏 —— `章节`（标题 + 检测名）、`实训任务`（标题 + 运行环境 key）。

### 4.6 `/classes` — 我的班级

页头：`我的班级` + 「查看授课班级、课程安排和学习进度。」

每个班级一个区块（`divide-y`）：

- 班级头：图标 `UsersRound`、班级名、`N 名学员 · 班级时区: <tz>`、状态 Badge（进行中 / 已结班 / 已停用）。
- `学员进度` 列表：学员姓名、`必修完成率: x/y (n%)`、`已保存草稿: n`；空态「此班级暂无学员。」
- 课程安排（每个 `Collapsible`）：
    - 触发器：`安排名称` + `版本标题 · v{n}` + 右侧「开放与截止设置」。
    - 展开 → `OfferingRulesForm`：每个章节的 `章节开放时间`、每个实训的 `实训截止时间`；`保存安排规则` → 「安排规则已保存。」/「规则未保存，请检查时间设置后重试。」
    - 空态「此班级尚无课程安排。」
- 底部 `CreateOfferingForm`：`安排名称`、`已发布课程版本`（`teacher_list_assignable_versions`）、`班级时区`、`创建课程安排` → `createOfferingAction`。
- 页头错误 `Alert`；无班级 → 「当前没有负责的班级。」

数据：`class_teachers`（教师班级）、`class_memberships`、`class_course_offerings` + `course_versions`、`lessons`（必修）、`learning_records`、`notebook_workspaces`（草稿数）、RPC `get_offering_lesson_access` / `get_offering_task_access`、RPC `teacher_list_assignable_versions`。

### 4.7 `/grading` — 待批改

1. 页头：`待批改` + 「查看本班提交、自动测试结果并提供最终反馈。」
2. 列表行（按提交时间倒序）：任务标题（h2）、`学员 · 班级安排`、提交时间；右侧状态 Badge：有反馈 → `审核通过`（default）/ `需要修改`（destructive）；无反馈 → `待审核`（secondary）；「打开提交 →」链接 `/grading/{id}`。
3. 空态「没有待处理的提交。」；错误 `Alert`。

- 数据：`submission_snapshots` 联 `class_course_offerings`、`profiles`、`tasks`、`grade_feedback`、`test_runs`。

### 4.8 `/grading/[submissionId]` — 提交批改

1. 返回链接「返回」。
2. 页头（下边框）：班级安排名、`h1` 任务标题、`学员: 姓名`、`提交时间 · 运行环境`、右上提交状态 Badge。
3. `实训说明`：任务 `instructions_markdown` 的 Markdown 预览（限宽 `max-w-3xl`）。
4. `提交快照`：逐单元 `Card` —— 标题 `Python n` / `Markdown n`；代码单元用 `CodeBlock`，Markdown 单元渲染预览。
5. `自动测试`：最新 `test_runs` 的状态 Badge（通过 / 未通过 / 运行超时 / 超出资源限制 / 平台故障）、`测试得分: n%`、时间；平台故障附「平台故障，不计入成绩」；`public_result` 用 `CodeBlock` 展示「公开测试反馈」。无运行记录 → 空态。
6. `提交详情`（评分表单，仅当最新测试有分数且提交 `status === "completed"`）→ `GradeSubmissionForm`：
    - 只读：`最终得分` 计算式「自动测试 {autoScore} × {autoWeight}% + 教师评分 {manualWeight}%」、通过分数、评分量规 JSON；
    - 输入：`教师评分`（0–100）、`教师评语`、`最终审核`（通过 / 需要修改）、`改分或退回原因`（低于通过分数或退回时必填）；
    - 提交「保存评分与反馈」→ 「评分已记录。」/「评分未保存，请检查分数和说明。」
7. `反馈历史`：按时间倒序的历史评分（决定 · `score%`、时间、评语、原因）；空态。

- 数据：`submission_snapshots`、RPC `teacher_get_submission_task`、`profiles`、`test_runs`、`grade_feedback`、`notebook_workspaces`（快照优先用工作区最新文档，否则用提交时 `document_snapshot`）；不存在 → `notFound()`。

### 4.9 `/settings` — 个人设置

- 页头：`个人设置` + 「教师账号信息」。
- 只读信息：`姓名`、`用户名`、`身份`（教师）。
- `退出登录` 按钮（`signOutAction`）。
- 没有可编辑资料表单：改名/改密走管理员重置或 `/change-password`。

---

## 5. 组件清单（已删除）

| 文件                                  | 导出                                                                                                                            | 职责                                                           |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `components/login-form.tsx`           | `LoginForm`                                                                                                                     | 用户名 / 密码 / 显示密码                                       |
| `components/change-password-form.tsx` | `ChangePasswordForm`                                                                                                            | 新密码 + 确认                                                  |
| `components/markdown-preview.tsx`     | `MarkdownPreview`                                                                                                               | 教师侧 Markdown 渲染（含 h2/h3、表格、代码块）                 |
| `components/course-forms.tsx`         | `CourseInfoForm`、`CourseVersionInfoForm`、`CreateVersionForm`、`LessonForm`、`LessonCheckForm`、`TaskForm`、`SubmitReviewForm` | 课程编辑器全部表单（含实时预览、JSON 校验、权重/量规校验）     |
| `components/class-forms.tsx`          | `CreateOfferingForm`、`OfferingRulesForm`                                                                                       | 创建课程安排（选版本 + 时区）、批量设置章节开放 / 实训截止时间 |
| `components/grading-form.tsx`         | `GradeSubmissionForm`                                                                                                           | 教师评分 + 评语 + 决定 + 理由，实时计算最终得分                |
| `components/theme-provider.tsx`       | `ThemeProvider`                                                                                                                 | next-themes 包装（含 `D` 快捷键切换）                          |

表单通用约定：`useActionState` + 内联成功/失败提示（`已保存。` / `保存失败，请重试。` / `正在保存`），提交按钮 `min-h-11`。结构化题目、Notebook、自动测试和评分量规使用可视化表单，提交前序列化为 API 所需配置对象。

---

## 6. i18n

- 现状：**只支持中文，文案硬编码在组件里**。应用不依赖 `next-intl`，没有 `i18n/request.ts`、`global.d.ts`，`app/layout.tsx` 固定 `<html lang="zh-CN">`。
- `packages/translation` 包整体保留（消息目录、`next-intl` 请求配置、`TranslationProvider`、`withTranslation()` 插件）。将来恢复多语言时，重新接回 `i18n/request.ts` + `global.d.ts` + `withTranslation()` 即可。
- 命名空间：`workspace`、`role`、`nav.*`、`login.*`、`changePassword.*`、`title`/`subtitle`/`welcome`（教学概览）、`homeMetrics.*`、`review`、`viewAll`、`classes`、`statusLabels.*`、`classesPage.*`、`coursesPage.*`、`gradingPage.*`、`profile.*`、`common.*`（`messages/teacher/zh-CN.json` 可作为文案与 key 命名的参考）。
- 枚举文案（如 `coursesPage.status.*`、`classesPage.classStatus.*`、`gradingPage.testStatus.*`）直接写成中文常量映射，不再走 `getMessages()`。

---

## 7. 视觉与交互约定

- 页面容器 `flex flex-col gap-7`；页头 `h1 text-2xl font-semibold` + `text-sm text-muted-foreground` 说明。
- 区块之间用 `border-t border-border pt-6` 分隔，列表用 `divide-y`；`Card` 只用于提交快照的单元展示。
- 编辑器里每个章节 / 实训用 `Collapsible` 折叠，`keepMounted` 保证表单状态不丢。
- 状态 Badge：default = 已发布/通过，destructive = 审核中/需修改/平台故障，secondary = 草稿/待审核。
- 所有时间用 `Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: <班级时区> })`。
- 交互控件 `min-h-11`；每区块 `aria-labelledby` + 稳定 `id`；图标按钮必须有 `aria-label`。

---

## 8. 本次删除的文件

```
app/page.tsx
app/login/page.tsx
app/change-password/page.tsx
app/classes/page.tsx
app/settings/page.tsx
app/courses/page.tsx
app/courses/[courseId]/page.tsx
app/grading/page.tsx
app/grading/[submissionId]/page.tsx
components/change-password-form.tsx
components/class-forms.tsx
components/course-forms.tsx
components/grading-form.tsx
components/login-form.tsx
components/markdown-preview.tsx
components/theme-provider.tsx
```

保留：`app/layout.tsx`（无样式骨架，`lang="zh-CN"`）、`app/page.tsx`（占位页）、`app/actions/*`、`lib/*`、`proxy.ts`、`components.json`、`postcss.config.mjs`。
`@zentrix/package-app_shell` 已整体删除；旧外壳样式参考 `git show 4eb1454:packages/app_shell/src/styles.css`。
