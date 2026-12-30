# 存储（Supabase Storage）

> 基线 HEAD `ff7bacf`（2026-12-30）。来源：`supabase/migrations/20261115130631_moderator_admin_storage.sql` 与 `20261228212511_scope_learning_writes_to_class_grant.sql`，以及 `apps/api/src/handlers/student.ts`、`scripts/setup/console/src/seed-remote.mjs`。

## 桶

| 桶 ID | 可见性 | 单文件上限 | 允许 MIME |
| --- | --- | --- | --- |
| `course-content` | private | 20 MiB（20971520） | `text/plain`, `text/markdown`, `application/json`, `text/csv`, `image/png`, `image/jpeg`, `image/webp`, `application/pdf` |
| `learner-files` | private | 20 MiB | `application/octet-stream`, `text/plain`, `text/csv`, `image/png`, `image/jpeg`, `image/webp`, `application/pdf` |
| `submission-snapshots` | private | 20 MiB | `application/octet-stream`, `application/json`, `text/plain`, `text/csv`, `image/png`, `image/jpeg`, `image/webp`, `application/pdf` |

三个桶均 `public = false`，通过 `storage.objects` 的 RLS 与短时签名 URL 访问。头像不在此处，使用 Vercel Blob 公开 URL（见 [`auth-and-session.md`](./auth-and-session.md)）。

## 路径约定

| 桶 | 对象路径（`storage.foldername(name)` 切片） | 说明 |
| --- | --- | --- |
| `course-content` | `course/<version_uuid>/lesson/<lesson_uuid>/<filename>` | 课程版本 → 章节的只读资料；测试片段均为 UUID 格式校验 |
| `learner-files` | `learner/<user_uuid>/<offering_uuid>/<filename>` | 学员在具体班级课程安排下的个人文件 |
| `submission-snapshots` | `submission/<submission_uuid>/<filename>` | 提交快照的冻结文件副本（按提交 ID 关联） |

示例：`seed-remote.mjs` 把 `supabase/seed-data/temperature-samples.csv` 上传到 `course/<VERSION_ID>/lesson/<LESSON_ID>/temperature-samples.csv`。

## `storage.objects` 策略（12 条）

初始 9 条在 `20261115130631`：

| 策略 | 操作 | 规则摘要 |
| --- | --- | --- |
| `course_content_read` | SELECT | `is_active_user()`；console、可编辑草稿版本者，或 via offering 可访问且该章节已开放（`is_lesson_open`）。 |
| `course_content_insert_editors` / `_update_editors` / `_delete_editors` | INSERT/UPDATE/DELETE | `is_active_teacher()` 且 `can_edit_draft_version(version_uuid)`，对象路径的 lesson 属于该 version。 |
| `learner_files_read_related` | SELECT | 本人 + `can_access_offering(offering)`；或该 offering 所属班级的教师；或 console。 |
| `learner_files_insert_owner` / `_update_owner` / `_delete_owner` | INSERT/UPDATE/DELETE | 路径第 2 段为本人 `auth.uid()` 且 `can_run_offering(offering)`。 |
| `submission_snapshots_read_related` | SELECT | `can_read_submission(submission_uuid)`。 |

`submission-snapshots` 没有 `authenticated` 写入策略（仅服务端/特权路径创建）；`learner-files` 与 `course-content` 的写入均在 RLS 下由用户客户端执行。

`20261228212511` 又追加 3 条 **RESTRICTIVE** 策略，把学员文件写入收紧到工作空间的实时授权：

| 策略 | 操作 | 规则 |
| --- | --- | --- |
| `learner_files_insert_live_workspace` | INSERT | `private.student_can_write_offering(offering_uuid)` |
| `learner_files_update_live_workspace` | UPDATE | 同上 |
| `learner_files_delete_live_workspace` | DELETE | 同上 |

## 访问方式

- **学员读课程资料**：`GET /v1/student/...` 的章节内容处理器（`apps/api/src/handlers/student.ts`）用 service_role 客户端 `storage.from("course-content").list("course/<version>/lesson/<lesson>")`，再对每个文件 `createSignedUrl(path, 60)` 生成 **60 秒**有效期的签名 URL 返回给前端。
- **种子脚本**：`pnpm setup:seed` 用 service_role 上传示例 CSV 并回读校验（`seed-remote.mjs`）。
- **个人文件/提交快照**：数据库与提交 RPC 保存/校验引用，执行器与读取路径以数据库契约与 RLS 策略为准；本文只记录已存在的存储策略与桶配置，前端上传页面实现情况以对应应用代码为准。
- 迁移对 `storage.objects` 的策略依赖 `private.can_edit_draft_version`、`can_access_offering`、`can_run_offering`、`can_read_submission`、`is_lesson_open`、`has_class_role` 等函数（见 [`rpc-catalog.md`](./rpc-catalog.md)）。
