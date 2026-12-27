# UI_SPEC — 学员端（apps/student）

> 状态：**UI 层已整体删除**，服务端逻辑（`app/actions/*`、`lib/*`、`proxy.ts`）保留。
> 本文件记录删除前的页面清单、每页内容与职责，作为重做 UI 的输入。
> 想找回原始 JSX 实现：`git show 4eb1454:apps/student/app/page.tsx`（4eb1454 是删除前最后一个完整 UI 版本）。

---

## 1. 应用概览

| 项        | 值                                                                   |
| --------- | -------------------------------------------------------------------- |
| 包名      | `@zentrix/app-student`                                               |
| 角色      | 学员（student）                                                      |
| 开发端口  | 8401（`next dev -p 8401`）                                           |
| 语言/框架 | Next.js App Router（RSC）+ React 19 + Supabase                       |
| 样式      | Tailwind v4 + `@zentrix/package-shadcn_ui`（shadcn `base-nova`）                    |
| Markdown  | `react-markdown` + `remark-gfm`（`components/markdown-content.tsx`） |
| 字体/主题 | `Inter`（`--font-sans`）、`@zentrix/package-app_shell` 的 `ThemeProvider`    |

### 认证与守卫

- `lib/student-session.ts`
    - `requireStudent()`：claim → `get_my_profile()`，要求 `role === "student"` 且 `status === "active"`；否则 `/login`（Supabase 不可用 → `/login?status=unavailable`）。
      `must_change_password` 为真 → `/change-password`。
    - `requireStudentPasswordChange()`：仅在需要改密时放行 `/change-password`。
- `lib/notebook.ts` / `lib/notebook-server.ts`：Notebook 文档结构（Markdown 单元 + Python 代码单元）与序列化/校验。
- `lib/execution-gate.ts`：执行/提交可用性判定（执行节点未被安全验证时禁止运行）。
- `proxy.ts`：刷新 Supabase 会话 Cookie。

### 已保留的服务端能力

| 文件                             | 导出                                                               |
| -------------------------------- | ------------------------------------------------------------------ |
| `app/actions/auth.ts`            | `loginAction`、`signOutAction`                                     |
| `app/actions/change-password.ts` | `changePasswordAction`                                             |
| `app/actions/lesson-check.ts`    | `submitCheckAction`                                                |
| `app/actions/notebook.ts`        | `saveNotebookAction`（带 revision 乐观锁）                         |
| `app/actions/run.ts`             | `requestRunAction`、`readRunStatusAction`（轮询单元运行状态/输出） |
| `app/actions/submission.ts`      | `submitNotebookAction`（入队自动测试）                             |

---

## 2. 全局外壳（原 `@zentrix/package-app_shell/WorkspaceShell`，包已删除）

结构同其它两端：左侧固定侧栏（品牌、分组标签、4 项导航、工作区 + 角色）；顶栏「主题 / 语言」切换；移动端（<768px）侧栏隐藏，改用底部 tab 导航。

- 工作区名 `学习空间`，角色 `学员`。
- 首屏 skip-link「跳至主要内容」；导航项 `min-h-11`。

### 导航项（4 项）

| 顺序 | 标签     | 路由       | 图标（lucide，按页面略有不同）                |
| ---- | -------- | ---------- | --------------------------------------------- |
| 1    | 首页     | `/`        | `GraduationCap`                               |
| 2    | 课程     | `/courses` | `BookOpen` / `BookOpenCheck` / `CalendarDays` |
| 3    | 班级     | `/classes` | `UsersRound` / `ClipboardCheck`               |
| 4    | 个人中心 | `/profile` | `CircleUserRound` / `CheckCircle2`            |

---

## 3. 路由总表

| 路由                                         | 文件（已删除）                      | 守卫                           | 一句话职责                                 |
| -------------------------------------------- | ----------------------------------- | ------------------------------ | ------------------------------------------ |
| `/login`                                     | `app/login/page.tsx`                | 无                             | 学员登录                                   |
| `/change-password`                           | `app/change-password/page.tsx`      | `requireStudentPasswordChange` | 强制修改临时密码                           |
| `/`                                          | `app/page.tsx`                      | `requireStudent`               | 学习首页（课程进度 / 今日任务 / 最新反馈） |
| `/courses`                                   | `app/courses/page.tsx`              | `requireStudent`               | 我的课程列表                               |
| `/courses/[offeringId]`                      | `app/courses/[offeringId]/page.tsx` | `requireStudent` + 访问校验    | 课程详情（目录 + 实训）                    |
| `/courses/[offeringId]/lessons/[lessonSlug]` | `.../lessons/[lessonSlug]/page.tsx` | 同上 + 课时开放校验            | 课时阅读 + 章节检测                        |
| `/courses/[offeringId]/tasks/[taskSlug]`     | `.../tasks/[taskSlug]/page.tsx`     | 同上 + 任务开放校验            | Notebook 实训工作区                        |
| `/classes`                                   | `app/classes/page.tsx`              | `requireStudent`               | 我的班级                                   |
| `/profile`                                   | `app/profile/page.tsx`              | `requireStudent`               | 个人中心                                   |

---

## 4. 页面规格

### 4.1 `/login` — 学员登录

- 布局：header（Z 品牌 + 主题/语言切换）+ 左右分栏（`md` 以上左侧品牌区、右侧 `Card`）。
- 左侧文案：`ZENTRIX` / 「专注学习与实践的工作空间。」/「请使用培训班管理员为你分配的账号登录。」
- 右侧：`Card` 标题「登录学习平台」，副标题「使用管理员分配的用户名和密码」；`LoginForm`（用户名、密码 + 显示/隐藏、登录、正在登录）。
- 错误：`?status=unavailable` → 「当前无法登录，请稍后重试。」；action `invalid` → 「用户名或密码不正确。」
- 文案：原先的 `login.*`（common 包 `common.login.*`）字段，现将中文直接写在组件里。

### 4.2 `/change-password` — 设置新密码

- 居中单卡（`max-w-lg`）：标题「设置新密码」+ 副标题「首次登录需要更改管理员提供的临时密码。」
- 字段：新密码、确认新密码、保存、正在保存；错误：两次不一致 / 少于 8 字符 / 更新失败。

### 4.3 `/` — 学习首页

1. 页头：问候「你好，{name}」+ `学习首页` + 「继续课程，查看近期任务和学习进度。」
2. 未加入班级时显示提示条：`暂未加入班级` + 「管理员完成班级分配后，你的课程会显示在这里。」
3. 两栏（`xl: 1.1fr / 0.9fr`）：
    - `我的课程`：每行课程名（版本标题）、班级名、`已完成 x/y · v{版本号}`、「查看课程 →」链接 `/courses/{offeringId}`，下方 `Progress` 进度条（必修课时完成率）。
    - `近期任务`：已开放且未过期任务（最多 5 条），显示任务标题、班级安排名、`截止: <时间>`（按班级时区格式化）；空态「当前没有已开放任务」。
4. 全宽 `最新反馈`：最近 3 条教师反馈 —— 任务标题、班级安排名、反馈正文、「查看反馈 →」跳 `/courses/{offeringId}/tasks/{taskSlug}`；空态「还没有教师反馈」。

- 数据：`class_course_offerings`、`lessons`、`learning_records`、`tasks`、`grade_feedback`、`profiles/tasks`（补全名称）；查询错误 → `Alert`。
- 课程/任务查询失败时整页只渲染错误提示 + 外壳。

### 4.4 `/courses` — 我的课程

- 页头：`我的课程` + 「班级安排的课程及当前学习进度。」
- 列表行：图标 `BookOpen`、版本标题、`班级名 · v{版本号}`、`已完成 x/y`、「进入课程 →」（primary 按钮）+ 进度条。
- 空态「暂无课程安排」；数据：`class_course_offerings` + `lessons`（required）+ `learning_records`。

### 4.5 `/courses/[offeringId]` — 课程详情

1. 返回链接「返回我的课程」。
2. 页头（下边框）：班级名、`h1` 版本标题、版本说明（保留换行）、`课程进度: N%`（完成课时 / 总课时）。
3. `课程目录`（有序列表）：
    - 每行：序号 Badge、课时标题、`必修/选修`、已完成则显示「已完成」Badge；
    - 可访问 → 「进入章节 →」链接 `/courses/{id}/lessons/{slug}`；
    - 不可访问 → 锁定 Badge：有前置未完成 →「尚未开放」，未到开放时间 →「未开放」。
4. `项目实训`：每行任务标题、`必修/选修`；可访问 → 「查看实训 →」；否则锁定 Badge「任务未开放」。
5. 空态「这门课程暂时没有可查看的内容。」

- 数据：`class_course_offerings`（联 classes / course_versions）、`lessons`、RPC `get_offering_lesson_access`、RPC `get_offering_task_access`、`learning_records`；不存在 → `notFound()`。

### 4.6 `/courses/[offeringId]/lessons/[lessonSlug]` — 课时阅读

- 未开放时：返回链接 + 锁定区块（图标 + 标题 + 「完成前置章节后将开放。」/ 开放时间）。
- 正常态：
    1. 返回链接「返回课程」。
    2. 页头：`课程标题 · 班级名`、`h1` 课时标题；已完成 → 「检测通过」Badge。
    3. 移动端提示条（`md:hidden`）：「完整图文学习、章节检测和 Notebook 操作请使用电脑继续。」（桌面端才渲染正文）
    4. Markdown 正文（`MarkdownContent`，`max-w-3xl`）。
    5. `课程数据`：附件列表（`Attachment` + 下载图标 + 文件名），链接为 Storage `course-content` 的 60 秒签名 URL（新窗口打开）。
    6. `章节检测`：
        - 标题（检测名或「章节检测」）+ 说明；
        - 若含编程题 → 提示「此检测包含编程题，在线执行服务尚未接入。」且不渲染答题表单；
        - 否则 `LessonCheckForm`：单选 / 多选 / 判断题作答 → 提交答案 → 得分、「检测通过」/「未通过，可以修改答案后重试。」/「答案暂时无法提交，请重试。」；
        - 未配置检测 → 「本章节暂未配置检测。」
- 数据：RPC `get_lesson_content`、`lesson_checks`、`assessment_questions`（题干 Markdown → 渲染为 ReactNode）、Storage 签名 URL；访问时 upsert `learning_records`（`last_accessed_at`）。
- 读取失败 → 「课程内容暂时无法读取。」

### 4.7 `/courses/[offeringId]/tasks/[taskSlug]` — Notebook 实训

- 未开放时：返回链接 + 锁定区块「此实训尚未开放。」
- 正常态（内容限宽 `max-w-5xl`）：
    1. 返回链接「返回课程」。
    2. 页头（下边框）：`课程标题 · 班级名`、`h1` 任务标题、`截止: <时间>`（带时钟图标）。
    3. 移动端提示（`md:hidden`）：「Notebook 编辑、保存和运行请使用电脑继续。」
    4. `实训说明`（桌面端）：Markdown（`instructions_markdown`）。
    5. `NotebookEditor`（桌面端）：见 §5。
    6. `提交记录`：每条提交的状态（排队中 / 执行中 / 测试完成 / 通过 / 未通过 / 运行超时 / 超出资源限制 / 平台故障）+ 时间；空态「还没有提交记录。」
    7. `自动测试`：每条 `test_runs` 的状态、得分（`score%` 或 `—`）、时间；若有 `public_result` → 折叠 `CodeBlock` 展示公开测试反馈 JSON；空态「自动测试结果会在执行完成后显示。」
    8. `教师反馈`：每条 `grade_feedback` —— 「审核通过」/「需要修改」、`score%`、评语正文、时间；空态「此提交还没有教师反馈。」
- 数据：`class_course_offerings`、`tasks`、RPC `get_offering_task_access`、`notebook_workspaces`（`document` + `revision`）、`submission_snapshots`、`test_runs`、`grade_feedback`；不存在 → `notFound()`。

### 4.8 `/classes` — 我的班级

- 页头：`我的班级` + 「查看所属班级与授课安排。」
- 列表行：图标 `UsersRound`、班级名、`时区: <tz>`、右侧状态 Badge（进行中 / 已结班 / 当前不可用）。
- 空态「暂无班级」；错误 `Alert`；数据：`class_memberships`（未移除）联 `classes`。

### 4.9 `/profile` — 个人中心

- 页头：`个人中心` + 「账号信息」。
- 只读信息表（`dl`，两列：标签 / 值）：`姓名`、`用户名`、`身份`（学员）。
- `退出登录` 按钮（`signOutAction`，带 `LogOut` 图标）。
- 说明：**没有**可编辑资料表单（旧 UI_PLAN 里提到的「可编辑资料表单」实际未实现）。

---

## 5. Notebook 编辑器（`components/notebook-editor.tsx`，已删除）

学员端最复杂的客户端组件，props：`offeringId`、`taskId`、`taskSlug`、`initialDocument`、`initialRevision`、`executionAvailable`、`hasPendingSubmission`。

功能：

- 两种单元：`Markdown 文本单元`、`Python 代码单元`，可增删上下移动、编辑源码。
- `保存草稿`：调用 `saveNotebookAction`，带 `revision` 乐观锁 —— 成功「已保存」；其他标签页修改导致冲突 → 「草稿在其他标签页中发生变化。请复制你的修改并刷新页面。」+ `重新载入已保存版本`；失败「保存失败，请重试。」
- `运行代码`：`requestRunAction` 入队后用 `readRunStatusAction` 定时轮询；状态文案：排队 / 运行中 / 本次运行未全部成功 / 超出时间或资源限制 / 运行服务暂时不可用；结果按单元展示 `单元输出`（stdout / stderr）。
- `提交实训`：`submitNotebookAction` → 「提交已进入自动测试队列。」；已有提交在测 → 「此实训已有提交正在测试。」；失败「提交未完成，请确认截止时间并重试。」
- `executionAvailable === false` 时整体禁用运行与提交并提示「执行服务尚未通过安全验证，目前不能运行或提交。草稿仍会保存在平台。」
- 移动端不渲染（页面层 `hidden md:block`）。

---

## 6. 组件清单（已删除）

| 文件                                  | 导出                 | 职责                                               |
| ------------------------------------- | -------------------- | -------------------------------------------------- |
| `components/login-form.tsx`           | `LoginForm`          | 用户名/密码/显示密码，`loginAction`                |
| `components/change-password-form.tsx` | `ChangePasswordForm` | 新密码 + 确认                                      |
| `components/markdown-content.tsx`     | `MarkdownContent`    | react-markdown + GFM，自定义 h2/h3/表格/代码块样式 |
| `components/lesson-check-form.tsx`    | `LessonCheckForm`    | 单选/多选/判断题作答与提交，显示得分与通过状态     |
| `components/notebook-editor.tsx`      | `NotebookEditor`     | 见 §5                                              |
| `components/theme-provider.tsx`       | `ThemeProvider`      | next-themes 包装（含 `D` 快捷键切换）              |

---

## 7. i18n

- 现状：**只支持中文，文案硬编码在组件里**。应用不依赖 `next-intl`，没有 `i18n/request.ts`、`global.d.ts`，`app/layout.tsx` 固定 `<html lang="zh-CN">`。
- `packages/translation` 包整体保留（消息目录、`next-intl` 请求配置、`TranslationProvider`、`withTranslation()` 插件）。将来恢复多语言时，重新接回 `i18n/request.ts` + `global.d.ts` + `withTranslation()` 即可。
- 命名空间：`workspace`、`role`、`nav.*`、`login.*`、`changePassword.*`、`home.*`、`courses.*`、`course.*`、`lesson.*`、`task.*`、`classes.*`、`profile.*`、`common.*`（`messages/student/zh-CN.json` 可作为文案与 key 命名的参考）。
- 枚举文案（如 `task.testStatus.*`、`task.feedbackDecision.*`）同样直接写成中文常量映射，不再走 `getMessages()`。

---

## 8. 视觉与交互约定

- 页面容器 `flex flex-col gap-7`；阅读类页面限宽 `max-w-3xl` / `max-w-5xl` 并居中。
- 分隔线优先 `divide-y divide-border border-y border-border`；不使用卡片阴影（`Card` 仅登录/改密）。
- 状态 Badge：default = 完成/通过，secondary = 中性，outline = 锁定，destructive = 故障。
- 时间统一 `Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: <班级时区> })`。
- 所有交互控件 `min-h-11`（44px）；桌面专属区块用 `hidden md:block`，并在移动端给出提示 Alert。
- 每区块 `aria-labelledby` 指向标题 `id`；附件/图标按钮必须有 `aria-label`。

---

## 9. 本次删除的文件

```
app/page.tsx
app/login/page.tsx
app/change-password/page.tsx
app/classes/page.tsx
app/profile/page.tsx
app/courses/page.tsx
app/courses/[offeringId]/page.tsx
app/courses/[offeringId]/lessons/[lessonSlug]/page.tsx
app/courses/[offeringId]/tasks/[taskSlug]/page.tsx
components/change-password-form.tsx
components/lesson-check-form.tsx
components/login-form.tsx
components/markdown-content.tsx
components/notebook-editor.tsx
components/theme-provider.tsx
```

保留：`app/layout.tsx`（无样式骨架，`lang="zh-CN"`）、`app/page.tsx`（占位页）、`app/actions/*`、`lib/*`、`proxy.ts`、`components.json`、`postcss.config.mjs`。
`@zentrix/package-app_shell` 已整体删除；旧外壳样式参考 `git show 4eb1454:packages/app_shell/src/styles.css`。
