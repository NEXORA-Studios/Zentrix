# 部署环境变量清单

> 基线 HEAD `ff7bacf`（2026-12-30）。本文按仓库配置文件（`.env.example`、`apps/api/.env.example`、`services/executor/.env.example`、各 `vercel.json`、源码中的 `process.env` 读取点）整理**配置目标**，不代表已部署或已实发验证。真实密钥只存各部署平台，不写入仓库；占位符不要直接上线。

## 1. 应用与 Vercel 项目

六个应用均为独立 Vercel 项目（各自 `vercel.json`：`framework: nextjs`、`installCommand: pnpm install --frozen-lockfile`、`buildCommand: pnpm --filter @zentrix/app-<name> build`）。开发端口与包名：

| 应用 | 包名 | 端口 | 需要的环境变量文件 |
| --- | --- | --- | --- |
| `apps/site` | `@zentrix/app-site` | 3000 | 根 `.env.local`（共享 Web） |
| `apps/student` | `@zentrix/app-student` | 8401 | 同上（经软链接） |
| `apps/teacher` | `@zentrix/app-teacher` | 8402 | 同上 |
| `apps/admin` | `@zentrix/app-admin` | 8403 | 同上 |
| `apps/console` | `@zentrix/app-console` | 8404 | 同上 |
| `apps/api` | `@zentrix/app-api` | 8400 | 独立 `apps/api/.env.local` |
| `services/executor` | `@zentrix/service-executor` | 无常驻 HTTP | `services/executor/.env`（部署节点自行配置） |

## 2. Web 应用（site / student / teacher / admin / console）

五个 Web 应用**不直连 Supabase**，不配置任何 Supabase key；只调用 `apps/api`。模板：根 `.env.example`。

| 变量 | 作用域 | 说明 |
| --- | --- | --- |
| `ZENTRIX_API_URL` | 全部 Web 应用 | `apps/api` 基础地址，本地默认 `http://127.0.0.1:8400`；服务端 Server Action/RSC 调用 |
| `ZENTRIX_SITE_URL` | 全部 Web 应用 | 主站地址（登录/改密/角色激活跳转），本地 `http://localhost:3000` |
| `ZENTRIX_COOKIE_DOMAIN` | 全部 Web 应用 | 生产填共享父域（如 `.example.com`）以跨子域共享 cookie；本地留空 |
| `NEXT_PUBLIC_SITE_URL` | site（构建时） | site 自身公开地址（`turbo.json` build env 要求） |
| `NEXT_PUBLIC_STUDENT_URL` | site | 学员端入口，缺省回落 `http://localhost:8401` |
| `NEXT_PUBLIC_TEACHER_URL` | site | 教师端入口，缺省 `http://localhost:8402` |
| `NEXT_PUBLIC_ADMIN_URL` | site | 组织管理端入口，缺省 `http://localhost:8403`；代码兼容旧名 `NEXT_PUBLIC_MODERATOR_URL` |
| `NEXT_PUBLIC_CONSOLE_URL` | site | 平台运维端入口，缺省 `http://localhost:8404` |
| `NEXT_PUBLIC_SIGNUP_URL` | site | 可选；“免费注册试用”按钮目标，缺省 `/auth/register?mode=open`（站内注册） |

说明：

- `ZENTRIX_AUTH_REDIRECT_URL` 出现在 `turbo.json` 的 `globalEnv` 与 `apps/api/.env.example` 注释中（注册/确认邮件回跳地址），当前源码直接读取点有限，配置时与 Supabase Auth 的 Site URL/Redirect URLs 保持一致。
- 新子站若接入，需补 `NEXT_PUBLIC_*_URL`；缺省端口见 `apps/site/lib/entry-points.ts`。

## 3. apps/api

模板：`apps/api/.env.example`。`apps/api/src/env.ts` 同时接受 `NEXT_PUBLIC_SUPABASE_*` 与其短名 `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY`；服务角色只读 `SUPABASE_SERVICE_ROLE_KEY`。

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`（或 `SUPABASE_URL`） | 是 | 自托管 Supabase 的 HTTPS/HTTP 入口 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`（或 `SUPABASE_PUBLISHABLE_KEY`） | 是 | anon/publishable key；用于登录、注册校验、用户 JWT 客户端 |
| `SUPABASE_SERVICE_ROLE_KEY` | 是 | service_role key；绝不暴露给浏览器或 `NEXT_PUBLIC_*` |
| `ZENTRIX_PAYMENT_PROVIDER` | 否 | 订阅/支付 Provider 名，默认 `manual`（`apps/api/src/handlers/subscriptions.ts`） |
| `ZENTRIX_AUTH_REDIRECT_URL` | 否 | 注册/邮箱确认回跳地址（模板注释项；以实际源码与 Supabase Auth 配置为准） |
| `BLOB_STORE_ID` | 头像功能需要 | Vercel Blob Store ID；OIDC 模式下与 `VERCEL_OIDC_TOKEN` 一起使用 |
| `VERCEL_OIDC_TOKEN` | 平台注入 | Vercel OIDC（本地可 `vercel env pull` 获取） |
| `BLOB_READ_WRITE_TOKEN` | 可选 | 传统 Blob token；OIDC 不可用时本地/兼容用 |

- `apps/api` 在 `turbo.json` 的 `@zentrix/app-api#dev/start` 中额外 `passThroughEnv`: `BLOB_STORE_ID`、`VERCEL_OIDC_TOKEN`、`BLOB_READ_WRITE_TOKEN`。
- 头像上传限制 PNG/JPEG/WebP/GIF ≤2 MiB；未配置 Blob 凭据时返回 `unavailable`。

## 4. 运维脚本（`scripts/setup/console`）

`pnpm setup:seed`（`@zentrix/script-setup_console seed`）读取 `apps/api/.env.local` 或进程环境：

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 是 | 与 API 相同 |
| `SUPABASE_SERVICE_ROLE_KEY` | 是 | 创建/复用 console 账号、应用 seed、上传 CSV、验证 fixture |
| `DB_URL` | 是 | 远程/目标 Postgres 直连串，用于应用迁移（`supabase db push --db-url "$DB_URL"`）与 seed SQL；不要提交 |
| `ZENTRIX_SEED_ADMIN_USERNAME` / `_NAME` / `_PASSWORD` | 否 | 初始 console 管理员（默认用户名 `admin`）；生成凭据写到 `temp/seed-credentials.json`（0600） |
| `ZENTRIX_SEED_ENV_IMAGE_DIGEST` | 否 | 可选为示例环境登记镜像摘要 |

Seed 行为：幂等，固定 UUID upsert 示例课程/班级/offering，关联现有 active teacher/student；上传 `supabase/seed-data/temperature-samples.csv` 到 `course-content`；登记 `python-basic-pytest-v1` 为 `unverified`（不自动激活，不修改既有环境）。详情见 `supabase/README.md`。

## 5. 执行器节点（`services/executor`）

模板：`services/executor/.env.example`。

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `SUPABASE_URL` | 是 | 必须 `https:`；worker 启动时校验 |
| `SUPABASE_SERVICE_ROLE_KEY` | 是 | 与 API 相同的 service_role key |
| `ZENTRIX_EXECUTION_NODE_KEY` | 是 | 节点键（`^[a-z0-9._-]{2,100}$`），需与 `execution_nodes.node_key` 一致 |
| `ZENTRIX_WORKER_CONCURRENCY` | 否 | 默认 4，限制在 1–8 |
| `DOCKER_HOST` | 否 | rootless Docker socket（如 `unix:///run/user/<uid>/docker.sock`） |
| `ZENTRIX_PROBE_IMAGE` | 否 | `attest.mjs` 探针镜像（示例 `alpine:3.20`） |
| `ZENTRIX_LOAD_TEST` / `ZENTRIX_LOAD_IMAGE` | 压测脚本用 | `scripts/load-runs.mjs` 需 `ZENTRIX_LOAD_TEST=1` + 镜像摘要；同时复用 `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` |

节点主机要求（`preflight.mjs`）：x86_64、≥4 vCPU、内存 ≥7680 MiB、Docker 数据盘 ≥24 GiB 且可用 ≥16 GiB、rootless Docker + seccomp，`/etc/zentrix/seccomp.json` 与仓库 `services/executor/security/seccomp.json` 字节一致。`supabase/config.toml` 里 `auto_expose_new_tables = false`，新表不会自动暴露到 Data API。

## 6. 本地开发与脚本

- 运行时：Node `>=26 <27`（`.nvmrc`=26）、pnpm 12（`packageManager: pnpm@12.31.0`）。
- 环境准备：
  ```bash
  pnpm install
  cp .env.example .env.local                 # Web 共享
  cp apps/api/.env.example apps/api/.env.local   # API 与 seed
  pnpm env:link                              # 在 apps/{site,student,teacher,admin,console} 建 .env.local 软链接
  ```
- `pnpm env:link`（`scripts/setup/link-env.mjs`）只创建指向根 `.env.local` 的软链接；若目标位置已有非软链接文件会报错，需先手动迁移/删除。
- 根脚本（`package.json`）：`pnpm dev`（`turbo dev --filter=./apps/*`）、`pnpm build`、`pnpm lint`、`pnpm typecheck`、`pnpm format`、`pnpm setup:seed`、`pnpm env:link`、`pnpm tool:launch-browser`（`scripts/dev/launch-isolated-chrome.mjs`）。
- 测试：Web 端测试在各 `apps/*/tests/*.test.mjs`（`node --test`）；执行器 `pnpm --filter @zentrix/service-executor test`；数据库 pgTAP 在 `supabase/tests/*.sql`（需 Supabase/Postgres 环境，本地未自动启动）。
- `supabase/config.toml` 的本地端口：API 54321、DB 54322、shadow 54320、Postgres 17（详见文件）。

## 7. 部署注意

- 只有 `apps/api` 与 `services/executor` 持有 Supabase service_role；`NEXT_PUBLIC_*` 中不得出现任何 Supabase key 或 service_role。
- 各 Web 应用必须配置相同的 `ZENTRIX_API_URL`、`ZENTRIX_SITE_URL`、`ZENTRIX_COOKIE_DOMAIN`（生产共享 cookie 依赖父域）。
- `ZENTRIX_PAYMENT_PROVIDER` 默认 `manual`；外部 Provider（如爱发电）尚未接入，等待审核与映射确认。
- 本文与 `apps/api/.env.example`、`services/executor/.env.example`、根 `.env.example` 应保持同步；变量新增/删除时同时更新 `turbo.json` 的 `globalEnv`/`passThroughEnv`。
