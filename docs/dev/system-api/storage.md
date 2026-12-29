# Storage 桶与策略

> 下文策略说明中的 admin 特权是历史命名 `private.is_active_admin()`，自 `20261225120100` 起要求 `console`，并非组织管理员。个人头像使用 Vercel Blob，不属于这些桶。

> 定义于 `supabase/migrations/20261115130631_moderator_admin_storage.sql`。三个桶，全部 **private**（`public=false`），单文件上限 20 MiB（`file_size_limit=20971520`）。访问经 `storage.foldername(name)` 路径分段 + `private.*` 校验。

## 桶清单

| 桶 | MIME 白名单 | 用途 |
| --- | --- | --- |
| `course-content` | `text/plain, text/markdown, application/json, text/csv, image/png, image/jpeg, image/webp, application/pdf` | 课时附件（教师上传，学生读） |
| `learner-files` | `application/octet-stream, text/plain, text/csv, image/png, image/jpeg, image/webp, application/pdf` | 学员上传的辅助文件 |
| `submission-snapshots` | `application/octet-stream, application/json, text/plain, text/csv, image/png, image/jpeg, image/webp, application/pdf` | 提交快照附件（当前代码中未见使用，预留） |

> `grant usage on schema storage to authenticated` 在建桶前执行，使 RLS 策略可被 `authenticated` 角色求值。

## 路径约定（RLS 依赖）

所有策略用 `storage.foldername(name)` 把对象路径按 `/` 切成数组，**逐段校验**。路径不符合约定 → `else false`（拒绝）。

### `course-content`
```
course/{course_version_id}/lesson/{lesson_id}/{filename}
  [1]='course'                      [2]=version uuid       [3]='lesson'   [4]=lesson uuid
```
- `[2]`、`[4]` 必须匹配 `^[0-9a-f]{8}-...$`（uuid）。
- 写策略额外校验 `exists (lessons l where l.id=[4] and l.course_version_id=[2])`——lesson 必须真正属于该 version。

### `learner-files`
```
learner/{student_id}/{offering_id}/{filename}
  [1]='learner'   [2]=student uuid   [3]=offering uuid
```

### `submission-snapshots`
```
submission/{submission_id}/{filename}
  [1]='submission'   [2]=submission uuid
```

## 策略详解

### course-content

| 策略 | 操作 | 角色 | 逻辑 |
| --- | --- | --- | --- |
| `course_content_read` | SELECT | authenticated + `is_active_user` | admin **或** `can_edit_draft_version(version)` **或** 存在 offering 使 `can_access_offering(offering)` 且 `is_lesson_open(offering, lesson)` |
| `course_content_insert_editors` | INSERT | authenticated + `is_active_teacher` | `can_edit_draft_version(version)` 且 lesson 属于 version |
| `course_content_update_editors` | UPDATE | authenticated + `is_active_teacher` | 同上（`using` + `with check` 一致） |
| `course_content_delete_editors` | DELETE | authenticated + `is_active_teacher` | 同上 |

**读路径双门**：教师/编辑可在 draft 期间读；学生只能在 lesson 开放后（`is_lesson_open` 含时间窗 + 前置满足）经可访问 offering 读。

### learner-files

| 策略 | 操作 | 逻辑 |
| --- | --- | --- |
| `learner_files_read_related` | SELECT | owner(`[2]=auth.uid()`) 且 `can_access_offering(offering)` **或** 同班 teacher **或** admin |
| `learner_files_insert_owner` | INSERT | `[2]=auth.uid()` 且 `can_run_offering(offering)` |
| `learner_files_update_owner` | UPDATE | 同 INSERT（`using`+`with check`） |
| `learner_files_delete_owner` | DELETE | 同 INSERT |

### submission-snapshots

| 策略 | 操作 | 逻辑 |
| --- | --- | --- |
| `submission_snapshots_read_related` | SELECT | `can_read_submission(submission_id)`（admin / 本人 / 同班 teacher） |

> 该桶无 INSERT/UPDATE/DELETE 策略——当前提交快照存 DB（`submission_snapshots.document_snapshot` jsonb），不走 Storage。桶为预留。

## 前端使用

### 学生读课时附件（`apps/student/app/portal/courses/[offeringId]/lessons/[lessonSlug]/page.tsx` → `apps/api/src/handlers/student.ts`）
```ts
const folder = `course/${versionId}/lesson/${lessonId}`;
const { data: assetEntries } = await supabase.storage
    .from("course-content").list(folder, { limit: 50, offset: 0 });
// 逐个 createSignedUrl(`${folder}/${file.name}`, 60) → 60 秒签名 URL
```
- 用 API 用户客户端（Bearer JWT）`list` + `createSignedUrl(..., 60)`。
- 签名 URL 60 秒过期；页面 RSC 渲染时生成，客户端直接 `<a href>` 下载。
- 无上传 UI（学生只读）。

### 教师上传附件
当前 `apps/teacher` 代码中**无 storage 调用**——RLS 策略已就绪（`can_edit_draft_version` + lesson 属于 version），但前端上传组件尚未实现。策略为未来功能预留。

### 学员文件上传
`learner-files` 桶策略就绪，但当前 student 前端**无上传调用**。预留。

## 安全要点

- **无 public 桶**：所有访问需 `authenticated` + RLS 通过。无匿名读。
- **路径即权限**：`storage.foldername` 是唯一鉴权依据；伪造路径段（非 uuid、错前缀）→ `else false`。
- **签名 URL 短命**：60s，仅用于已通过 RLS 的对象。
- **MIME 白名单**：上传时 Supabase 校验 `allowed_mime_types`；`application/octet-stream` 作为兜底（learner-files / submission-snapshots）。
- **20 MiB 上限**：`file_size_limit` 在桶级强制。
