# UI_SPEC — 平台管理端（apps/moderator）

> 状态：**UI 层已整体删除**，服务端逻辑（`app/actions/*`、`lib/*`、`proxy.ts`）保留。
> 本文件记录删除前的页面清单、每页内容与职责，作为重做 UI 的输入。
> 想找回原始 JSX 实现：`git show 4eb1454:apps/moderator/app/page.tsx`（4eb1454 是删除前最后一个完整 UI 版本）。

---

## 1. 应用概览

| 项        | 值                                                                                   |
| --------- | ------------------------------------------------------------------------------------ |
| 包名      | `@zentrix/app-console`                                                               |
| 角色      | 平台运维（console）                                                                  |
| 开发端口  | 8403（`next dev -p 8403`）                                                           |
| 语言/框架 | Next.js App Router（RSC）+ React 19 + Supabase                                       |
| 样式      | Tailwind v4 + shadcn 风格组件库 `@zentrix/package-shadcn_ui`（`base-nova` style，中性色，RTL 预留） |
| 字体      | `Inter`（`--font-sans`）                                                             |
| 主题      | `@zentrix/package-app_shell` 的 `ThemeProvider`（next-themes，`class` 属性，亮/暗）          |

### 认证与守卫

- `lib/admin-session.ts`
    - `requireAdmin()`：校验 Supabase claim → `get_my_profile()` RPC，要求 `role === "admin"`、`status === "active"`；
      失败跳 `/login` 或 `/login?status=wrong-role`，Supabase 客户端不可用时跳 `/login?status=unavailable`。
      `must_change_password` 为真时跳 `/change-password`。返回 `{ supabase, profile, admin }`（`admin` 为 service-role 客户端）。
    - `requireAdminPasswordChange()`：仅当 `must_change_password` 为真时放行 `/change-password`，否则跳 `/`。
- `proxy.ts`：全局刷新 Supabase 会话 Cookie。

### 已保留的服务端能力（重建 UI 时可直接复用）

| 文件                                  | 导出                                                                                                                                             |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `app/actions/auth.ts`                 | `loginAction`、`signOutAction`、`changePasswordAction`                                                                                           |
| `app/actions/administration.ts`       | `previewAccountCsvAction`、`importAccountCsvAction`、`createClassAction`、`setMembershipAction`、`setAccountStatusAction`、`resetPasswordAction` |
| `app/actions/courses.ts`              | `reviewCourseAction`、`setCourseStatusAction`、`setOfferingStatusAction`                                                                         |
| `app/actions/runtime.ts`              | `saveEnvironmentAction`、`updateRuntimeSettingAction`                                                                                            |
| `lib/supabase/admin.ts` / `server.ts` | service-role 客户端 / SSR 客户端                                                                                                                 |
| `lib/runtime-limits.ts`               | `resolveExecutionJobLimit(value)`：解析并发上限配置                                                                                              |

---

## 2. 全局外壳（原 `@zentrix/package-app_shell/WorkspaceShell`，包已删除）

所有登录后页面统一包裹在 `WorkspaceShell` 中：

```
┌─────────────┬──────────────────────────────────────────────┐
│ 侧栏 15rem  │ 顶栏：品牌(移动端) + 主题切换 + 语言切换      │
│  Z 品牌     ├──────────────────────────────────────────────┤
│  分组标签   │                                              │
│  导航项 ×5  │   主内容区 <main id="main-content">           │
│  当前工作区 │                                              │
│  角色       │                                              │
└─────────────┴──────────────────────────────────────────────┘
  移动端(<768px)：侧栏隐藏 → 底部 tab 导航 + 顶栏显示品牌与角色
```

- 无障碍：首屏 `跳至主要内容` skip-link；`aria-current="page"` 标记当前项；导航项 `min-h-11`（44px 触控目标）。
- 顶栏右侧「显示设置」：主题切换按钮（亮/暗）+ 语言切换（中文 / English）。
- 工作区名 `平台管理`，角色标签 `管理员`（中文文案直接硬编码）。

### 导航项（5 项，顺序固定）

| 顺序 | 标签       | 路由        | 图标（lucide）                                |
| ---- | ---------- | ----------- | --------------------------------------------- |
| 1    | 平台概览   | `/`         | `LayoutDashboard`（部分页面用 `ShieldCheck`） |
| 2    | 用户与班级 | `/users`    | `UsersRound`                                  |
| 3    | 课程审核   | `/courses`  | `BookOpenCheck`                               |
| 4    | 运行管理   | `/runtime`  | `GraduationCap`                               |
| 5    | 系统设置   | `/settings` | `Settings2`                                   |

---

## 3. 路由总表

| 路由                   | 文件（已删除）                     | 守卫                         | 一句话职责                 |
| ---------------------- | ---------------------------------- | ---------------------------- | -------------------------- |
| `/login`               | `app/login/page.tsx`               | 无（已登录会继续走自己流程） | 管理员登录                 |
| `/change-password`     | `app/change-password/page.tsx`     | `requireAdminPasswordChange` | 强制修改临时密码           |
| `/`                    | `app/page.tsx`                     | `requireAdmin`               | 平台概览仪表盘             |
| `/users`               | `app/users/page.tsx`               | `requireAdmin`               | 账号与班级管理             |
| `/courses`             | `app/courses/page.tsx`             | `requireAdmin`               | 课程版本列表与审核入口     |
| `/courses/[versionId]` | `app/courses/[versionId]/page.tsx` | `requireAdmin`               | 单版本审核详情             |
| `/runtime`             | `app/runtime/page.tsx`             | `requireAdmin`               | 运行环境 / 执行节点 / 队列 |
| `/settings`            | `app/settings/page.tsx`            | `requireAdmin`               | 运行配置 + 审计日志        |

---

## 4. 页面规格

### 4.1 `/login` — 管理员登录

- 布局：左右分栏（`md` 以上）。左侧品牌区：`ZENTRIX` 小标 + 标语「清晰掌握平台运营与教学秩序。」+ 说明「使用一次性初始化命令创建的管理员账号登录。」；右侧 `Card` 内登录表单。移动端只显示右侧表单。
- 顶部 header：Z 标识 + `ZENTRIX` 文字链，右侧主题切换 / 语言切换。
- 表单字段：`用户名`、`密码`（带显示/隐藏密码切换）、提交按钮「登录」、提交中「正在登录」。
- 错误提示（`Alert` destructive）：`?status=unavailable` → 「当前无法登录，请稍后重试。」；`?status=wrong-role` → 「此账号不属于平台管理员。」；action 返回 `invalid` → 「用户名或密码不正确。」
- 数据/动作：`loginAction`；成功后按 `next` 参数或 `/` 跳转。
- 文案：原先的 `login`（+ `common.login`）字段，现将中文直接写在组件里。

### 4.2 `/change-password` — 设置新密码

- 布局：header 同登录页 + 居中 `max-w-lg` 的单张 `Card`。
- 文案：标题「设置新密码」，副标题「首次登录需要更改临时密码。」
- 字段：`新密码`、`确认新密码`、提交「保存新密码」、提交中「正在保存」。
- 校验错误：`mismatch` 两次不一致、`invalid` 少于 8 字符、`failed` 更新失败。
- 数据/动作：`requireAdminPasswordChange()` + `changePasswordAction`。
- 文案：原先的 `changePassword`（+ `common.changePassword`）字段，现将中文直接写在组件里。

### 4.3 `/` — 平台概览

结构（自上而下）：

1. 页头：`平台概览` + 「查看平台账号、课程审核与运行状态。」
2. 指标条（4 格横排，`divide-x`，移动端折行）：`启用学员`、`启用教师`、`进行中班级`、`待审核课程`（各带图标，数字 `tabular-nums`）。
    - 数据：`profiles` 按 role+active 计数、`classes` status=active 计数、`course_versions` status=in_review 计数。
3. 两栏区域（`xl: 1.2fr / 0.8fr`）：
    - 左：`运行状态` 列表，3 行 —— `数据库`（healthy，「管理查询已完成」）、`执行节点`（healthy / degraded / unavailable，「并发上限」+「上限在领取任务时强制生效；自动测试另有 3 个并发子上限。」）、`自动测试队列`（running 判定 healthy；显示排队+执行中数量）。行下方汇总「正在执行的自动测试：{count}。」
    - 右：`审计事件` 列表（最近 5 条），每条 `action`、`object_type · object_id`、时间；右上「查看」链接到 `/settings`；空态「没有审计记录。」
    - 数据：`execution_nodes`、`submission_snapshots`（queued/running/system_failure，最近 5）、`audit_events`（最近 5）、`runtime_settings` 的 `execution.concurrent_job_limit`。

- 指标同时作为「用户 / 课程 / 运行环境」管理的入口说明。

### 4.4 `/users` — 用户与班级

结构：

1. 页头：`用户与班级` + 「管理员创建学生和教师账号，统一管理班级成员。」；右侧搜索表单（`GET /users?q=`，按 `username` / `display_name` ilike 模糊匹配，输入截断 80 字符）。
2. `账号` 区块 — 表格（`min-w` 横向滚动）：`用户名`（等宽字体）、`姓名`、`角色`（学员/教师/管理员）、`状态`（Badge：启用/停用）、`创建时间`、操作列。
    - 操作列（仅非 admin）：`重置临时密码`（`ResetPasswordForm`，生成并展示一次性临时密码 + 操作原因）、`停用账号`/`启用账号`（`AccountStatusForm`，需填操作原因）。
    - 空态「没有匹配的账号。」；查询错误显示 `Alert`。
    - 数据：`profiles`（最近 250 条）。
3. `批量导入账号` 区块 — 说明「CSV 列：username,display_name,role（student 或 teacher）」；`CsvImportForm`：
    - 选择 CSV 文件 → `预览导入` → 表格预览（行号、用户名、姓名、角色、校验：有效/错误 + 错误原因：用户名字符规则、姓名长度、角色非法、CSV 内重复、用户名已存在）→ `创建账号`。
    - 结果：已创建账号列表（用户名 + 临时密码），警示「请立即保存或下载凭据…」，提供 `下载凭据 CSV`；限制「每次最多导入 200 个账号」；错误码 `invalid-csv` / `has-errors` / `partial-import`。
4. `班级` 区块 — `CreateClassForm`（班级名称 + 时区下拉：Asia/Shanghai、Asia/Hong_Kong、Asia/Tokyo、UTC、America/Los_Angeles、Europe/London）；班级列表每行可折叠（`Collapsible`）：标题 = 班级名 + 「时区 · 状态」+「N 名学员」；展开后 `MembershipForm`（指定教师、分配学员、移除成员，均需操作原因）。
    - 空态「没有匹配的班级。」
    - 数据：`classes`、`class_memberships`、`class_teachers`。

### 4.5 `/courses` — 课程审核列表

1. 页头：`课程审核` + 「审核课程版本，管理下架与紧急禁用。」
2. `待审核` 区块：只列 `course_versions.status = in_review` 的版本，行内显示课程标题、版本号、负责人、提交时间 + 「检查课程」链接到 `/courses/{versionId}`；空态「没有待审核课程。」
3. 全部版本列表：课程标题、`版本`、状态 Badge（草稿 / 审核中 / 已发布 / 已下架）、`负责人`、`N 个版本`、`班级安排` 数量、「检查课程」入口。
4. 空态「没有课程数据。」；查询错误 `Alert`。

- 数据：`course_versions`（200）、`courses`（200）、`class_course_offerings`、`profiles`（补全负责人姓名）。
- 附带说明：`contentAudit`「查看草稿和提交会记录管理员审计事件。」

### 4.6 `/courses/[versionId]` — 版本审核详情

1. 顶部：返回链接「返回」；`version.title` 作为 h1，下方 `课程标题 · 负责人: 姓名`；状态与版本号。
2. `待审核` 区块：说明「查看草稿和提交会记录管理员审计事件。」+ `ReviewCourseForm`：
    - `审核意见或操作原因` 文本域；
    - 主操作「审核通过并发布」→ `reviewCourseAction(approve)`；
    - 次操作「退回修改」→ `reviewCourseAction(return)`。
3. `章节内容`：每章显示标题、`必修/选修`、排序、开放时间；整行链接到 `/courses/{versionId}/lessons/{lessonSlug}`，不再使用弹窗。
4. `实训任务`：每个任务显示标题、`必修/选修`、开放/截止时间、运行环境；整行链接到 `/courses/{versionId}/tasks/{taskSlug}`，不再使用弹窗。
5. `待审核` 下方的审核历史时间线（`course_review_events`：动作、操作者、原因、时间）。
6. `班级安排`：该版本已开课的班级列表（班级名、时区、状态），每行 `OfferingStatusForm`：「紧急禁用」/「恢复访问」（需操作原因）；提示「班级已使用该版本；新版本不会改变现有安排。」
7. 课程级状态操作 `CourseStatusForm`：`课程下架` / `恢复课程`。
8. 无权限/不存在 → `notFound()`。

### 4.6.1 `/courses/[versionId]/lessons/[lessonSlug]` — 章节审阅

1. 页头：返回版本审核；课程标题、版本号、负责人、章节标题、必修/选修、检测题数、slug、开放时间。
2. `正文` Tab：Markdown 正文；围栏代码块使用 `CellContainer` 渲染为只读 Cell。
3. `检测` Tab：检测标题与通过分数；每题显示题型、分值、Markdown 题干、选项与正确答案标记；编程题自动判分用例以 JSON Cell 呈现。
4. 空态：无正文 / 未配置检测 / 检测没有题目。

### 4.6.2 `/courses/[versionId]/tasks/[taskSlug]` — 实训审阅

1. 页头：返回版本审核；课程标题、版本号、负责人、实训标题、必修/选修、Notebook 单元数。
2. 元数据：开放时间、截止时间、实训标识、运行环境。
3. `实训说明` Tab：Markdown 说明；围栏代码块渲染为只读 Cell。
4. `Notebook 模板` Tab：按模板顺序渲染代码 / Markdown 单元，使用 `CellContainer`；标记「学员填写 / 模板内容」；空模板显示空态。
5. `自动测试` Tab：展示模式、用例数、公开/隐藏数量；每个用例用 Cell 呈现 pytest 代码或标准输入 / 期望输出；保留「查看原始 JSON」。
6. `评分量规` Tab：评分项表格（ID / 名称 / 分值）与总分；保留「查看原始 JSON」。

- 数据：`course_versions`、`courses`、`lessons`、`tasks`、`course_editors`、`class_course_offerings`、`course_review_events`、`lesson_checks`、`assessment_questions`、`profiles`；访问时写 `audit_events`。

### 4.7 `/runtime` — 环境与运行

1. 页头：`环境与运行` + 「维护版本化 Python 环境，查看执行节点与测试队列。」
2. 指标条（3 格）：`受管环境`（总数）、`执行节点`（healthy/total）、`并发任务上限 / 测试队列`（`jobLimit · queued`）+ 说明「上限在领取任务时强制生效；自动测试另有 3 个并发子上限。」
3. `受管环境` 区块：列表（每项可折叠），行内 `environment_key` + `display_name` + 状态 Badge（`启用` / `已停用` / `未验证`）；展开显示类别、Python 版本、镜像摘要、锁定依赖（JSON）；空态「没有受管环境。」
    - 新增表单 `EnvironmentForm`：`环境标识`、`名称`、`类别`、`Python 版本`、`镜像摘要`、`锁定依赖`、`操作原因`，提交「保存为未验证环境」。
4. `执行节点` 区块 — 表格：`节点`、`状态`、`CPU`（used/capacity）、`内存`（MiB）、`磁盘`、`隔离证明`（已验证/未验证）、`最近心跳`；空态「没有执行节点已注册。」
    - 数据：`execution_nodes`（含 seccomp/apparmor/rootless/网络隔离/只读根/无宿主挂载/资源限制/隐藏测试隔离等安全字段）。
5. `测试队列` 区块：`submission_snapshots` 中 queued / running / system_failure（最多 100 条），行内状态、班级安排名、时间；底部「N 项平台故障需要检查」；空态「队列中没有提交。」
6. `运行配置` 区块：`RuntimeSettingForm` —— 选择 `setting` key、填写 `配置值（JSON）`、`操作原因`，提交「更新配置」。

- 数据：`managed_environments`、`execution_nodes`、`submission_snapshots`、`runtime_settings`（`lib/runtime-limits.ts` 解析并发上限）。

### 4.8 `/settings` — 系统设置与审计

> 注意：页面标题是「系统设置与审计」，**不是**个人资料页。

1. 页头：`系统设置与审计` + 「查看平台规则、运行设置和管理员操作记录。」
2. 保留与备份说明条（图标 `Database`）：`默认业务数据保留两年；删除需记录原因并二次确认。` / `小范围试用使用手动备份与恢复验证，不构成公开上线灾备承诺。`
3. `运行配置`：`runtime_settings` 列表（`setting_key` 等宽 + `description` 小字；右侧 `CodeBlock` 展示 JSON 值 + `操作者 · 更新时间`）；空态「尚无管理员自定义运行配置。」；下方 `RuntimeSettingForm` 用于更新配置。
4. `审计事件`：表格 100 条 —— `时间`、`操作者`、`动作`、`对象`（object_type + object_id）、`结果`、`原因`；空态「没有审计记录。」

- 数据：`runtime_settings`、`audit_events`（100）、`profiles`（500，用于映射姓名）。

---

## 5. 组件清单（已删除，重建时按需重写）

| 文件                                  | 导出                                                         | 职责                                                                      |
| ------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------- |
| `components/login-form.tsx`           | `LoginForm`                                                  | 用户名/密码/显示密码切换，`useActionState(loginAction)`                   |
| `components/change-password-form.tsx` | `ChangePasswordForm`                                         | 新密码/确认，`changePasswordAction`                                       |
| `components/account-status-form.tsx`  | `AccountStatusForm`                                          | 启用/停用账号 + 原因，`setAccountStatusAction`                            |
| `components/reset-password-form.tsx`  | `ResetPasswordForm`                                          | 重置临时密码并就地展示一次性密码                                          |
| `components/create-class-form.tsx`    | `CreateClassForm`                                            | 建班（名称 + 时区）                                                       |
| `components/membership-form.tsx`      | `MembershipForm`                                             | 教师指派 / 学员分配 / 移除，含原因                                        |
| `components/csv-import-form.tsx`      | `CsvImportForm`                                              | CSV 上传 → 预览校验 → 导入 → 凭据下载（客户端状态机）                     |
| `components/course-actions.tsx`       | `ReviewCourseForm`、`CourseStatusForm`、`OfferingStatusForm` | 审核通过/退回、课程下架/恢复、安排紧急禁用/恢复                           |
| `components/runtime-forms.tsx`        | `EnvironmentForm`、`RuntimeSettingForm`                      | 受管环境登记、运行配置 JSON 更新                                          |
| `components/theme-provider.tsx`       | `ThemeProvider`                                              | 本地 next-themes 包装（含 `D` 快捷键切换主题；最终以 app-shell 版本为准） |

通用模式：所有变更表单 = 「字段 + `操作原因` + 提交按钮 + 成功/失败内联提示（`已保存` / `操作未完成，请检查输入并重试。`）」，全部 `min-h-11` 触控高度。

---

## 6. i18n

- 现状：**只支持中文，文案硬编码在组件里**。应用不依赖 `next-intl`，没有 `i18n/request.ts`、`global.d.ts`，`app/layout.tsx` 固定 `<html lang="zh-CN">`。
- `packages/translation` 包整体保留（消息目录、`next-intl` 请求配置、`TranslationProvider`、`withTranslation()` 插件）。将来恢复多语言时，重新接回 `i18n/request.ts` + `global.d.ts` + `withTranslation()` 即可。
- 命名空间：`workspace`、`role`、`nav.*`、`common.*`、`login.*`、`changePassword.*`、`overview.*`、`users.*`、`courses.*`、`runtime.*`、`settings.*`（`messages/moderator/zh-CN.json` 可作为文案与 key 命名的参考）。
- 主题切换文案在 `messages/common/zh-CN.json` 的 `Shell.*`。

---

## 7. 视觉与交互约定（重建时请沿用）

- 版式：内容限宽，页头 `h1 text-2xl font-semibold` + 说明 `text-sm text-muted-foreground`；区块间距 `gap-7`/`gap-8`。
- 分隔优先用 `divide-y divide-border border-y border-border`，而不是卡片阴影；仅登录/改密用 `Card`。
- 状态用 `Badge`：default = 正常/已发布，secondary = 中性/停用，destructive = 需关注/平台故障。
- 数字一律 `tabular-nums`；时间用 `Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" })`，必要时带班级时区。
- 空态统一 `Empty` + `EmptyHeader` + `EmptyDescription`；错误统一 `Alert variant="destructive" role="alert"`。
- 每个表单控件 `min-h-11`；每区块用 `aria-labelledby` 关联标题，标题有稳定 `id`。
- 表格横向滚动用外层 `overflow-x-auto`，表格 `min-w-*`。

---

## 8. 本次删除的文件

```
app/page.tsx
app/login/page.tsx
app/change-password/page.tsx
app/users/page.tsx
app/courses/page.tsx
app/courses/[versionId]/page.tsx
app/runtime/page.tsx
app/settings/page.tsx
components/account-status-form.tsx
components/change-password-form.tsx
components/course-actions.tsx
components/create-class-form.tsx
components/csv-import-form.tsx
components/login-form.tsx
components/membership-form.tsx
components/reset-password-form.tsx
components/runtime-forms.tsx
components/theme-provider.tsx
```

保留：`app/layout.tsx`（无样式骨架，`lang="zh-CN"`）、`app/page.tsx`（占位页）、`app/actions/*`、`lib/*`、`proxy.ts`、`components.json`、`postcss.config.mjs`、`scripts/*`。
`@zentrix/package-app_shell` 已整体删除；如需核对旧样式（`.z-shell`、`.z-sidebar`、`.z-topbar`、`.z-mobile-nav`、`.z-skip-link` 等）用 `git show 4eb1454:packages/app_shell/src/styles.css`。
