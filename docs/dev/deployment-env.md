# 部署环境变量清单

按项目列出目标配置（基线 `7ed0e1b`，不代表已部署或实发验证）。占位符 `{{...}}` 表示从既有部署中读取，不要写入仓库。

本地 Web 环境文件统一放在仓库根目录：`.env.example` / `.env.local` 供 site 与四个子站共享，各 Web app 的 `.env.example` 指向根模板，`.env.local` 由 `pnpm env:link` 软链接分发。API 环境保留在 `apps/api/.env.example` / `apps/api/.env.local`（API 与 `scripts/setup/console/*` 使用，包含 `pnpm setup:seed` 需要的 `DB_URL`）。

## 1. Web 应用（Vercel，各自独立项目）

四个业务端（student / teacher / admin / console）和主站（site）都**不直连 Supabase**，只通过 `apps/api` 读写数据与会话。
site 提供统一登录/注册/改密（页面在 `/auth/login`、`/auth/register`、`/auth/verify-email`、`/auth/resend-confirmation`、`/auth/change-password`、`/auth/roles`、`/profile`），并持有与四个子站共享的 `zentrix.session` cookie。
只有 `apps/api` 需要配置 Supabase 服务端变量（见下表）。

| 变量                                   | 值                                              | 作用域               | 说明                                                     |
| -------------------------------------- | ----------------------------------------------- | -------------------- | -------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | `https://supabase.<domain>`                     | Production + Preview | 仅 `apps/api`；服务端访问 Supabase                       |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 节点 `/opt/zentrix/supabase/.env` 的 `ANON_KEY` | Production + Preview | 仅 `apps/api`；可用于登录/注册校验                       |
| `SUPABASE_SERVICE_ROLE_KEY`            | 同文件的 `SERVICE_ROLE_KEY`                     | Production + Preview | 仅 `apps/api` 服务端；绝不暴露给浏览器或 `NEXT_PUBLIC_*` |
| `BLOB_STORE_ID`                        | Vercel Blob Store ID（`store_...`）              | Production + Preview（本地开发需额外连接 Development） | 仅 `apps/api`；OIDC 模式下与 `VERCEL_OIDC_TOKEN` 配合上传头像 |
| `BLOB_READ_WRITE_TOKEN`                | 可选，传统 read-write token                     | 仅本地开发按需                   | 仅 `apps/api`；OIDC 未启用 Development 时可在本地临时填写 |

| 项目    | 根目录         | 包名                   |
| ------- | -------------- | ---------------------- |
| api     | `apps/api`     | `@zentrix/app-api`     |
| site    | `apps/site`    | `@zentrix/app-site`    |
| student | `apps/student` | `@zentrix/app-student` |
| teacher | `apps/teacher` | `@zentrix/app-teacher` |
| admin   | `apps/admin`   | `@zentrix/app-admin`   |
| console | `apps/console` | `@zentrix/app-console` |

主站入口与共享会话（子站 URL 未配置时回落到 localhost；生产需填正式地址）：

| 变量                      | 值                                                             |
| ------------------------- | -------------------------------------------------------------- |
| `NEXT_PUBLIC_STUDENT_URL` | `https://student.<domain>`                                     |
| `NEXT_PUBLIC_TEACHER_URL` | `https://teacher.<domain>`                                     |
| `NEXT_PUBLIC_ADMIN_URL`   | `https://admin.<domain>`（兼容旧 `NEXT_PUBLIC_MODERATOR_URL`） |
| `NEXT_PUBLIC_CONSOLE_URL` | `https://console.<domain>`                                     |
| `NEXT_PUBLIC_SIGNUP_URL`  | 可选，默认主站 `/auth/register?mode=open`；也可指向外部注册页  |
| `ZENTRIX_API_URL`         | 主站调用 API 的地址，例如 `https://api.<domain>`（服务端变量） |
| `ZENTRIX_COOKIE_DOMAIN`   | 生产必填，共享 cookie 父域，如 `.example.com`；本地开发留空    |

四个子站（student / teacher / admin / console）额外需要（服务端变量）：

| 变量                    | 值                                                                        |
| ----------------------- | ------------------------------------------------------------------------- |
| `ZENTRIX_SITE_URL`      | 主站地址 `https://<domain>`（未登录、改密、退出时跳主站）                 |
| `ZENTRIX_COOKIE_DOMAIN` | 与主站相同的父域 `.example.com`；否则主站登录的 cookie 不会被子站看到     |
| `ZENTRIX_API_URL`       | API 地址，例如 `https://api.<domain>`（默认本地 `http://127.0.0.1:8400`） |

> 统一认证依赖共享 cookie：主站与四端必须处于同一可注册域（如 `example.com` / `*.example.com`），
> 并通过 `ZENTRIX_COOKIE_DOMAIN=.example.com` 显式设置 `Domain`。本地 `localhost` 不同端口默认共享 cookie，无需设置。

API 可选变量（订阅/支付 Provider，默认 `manual` = Console 人工确认收款）：

| 变量                        | 值                                                                   |
| --------------------------- | -------------------------------------------------------------------- |
| `ZENTRIX_PAYMENT_PROVIDER`  | 留空或 `manual`；只注册了人工 Provider，拒绝 Webhook。爱发电等待审核，不要配置为 `afdian`    |
| `ZENTRIX_AUTH_REDIRECT_URL` | 已不再用于开放账户注册确认；确认通过主站验证码页面完成 |

Vercel 设置：Root Directory 选上表目录；打开 "Include files outside the root directory"（依赖 `packages/*` 工作区包）；Node 26.x（与根 `engines.node` 一致）。Install / Build 命令写在各自 `vercel.json`（`pnpm install --frozen-lockfile` / `pnpm --filter @zentrix/app-<app> build`），若项目上有旧的 Override 需先清掉，控制台 Override 优先于 `vercel.json`。

以下变量仅手动执行 `pnpm setup:seed`（`scripts/setup/console/src/seed-remote.mjs`）时需要，不需要配置到 Vercel：

| 变量                             | 说明                                                                                     |
| -------------------------------- | ---------------------------------------------------------------------------------------- |
| `DB_URL`                         | 远端 Postgres 直连，用于执行 `seed.sql` 与校验                                           |
| `ZENTRIX_SEED_ADMIN_USERNAME`    | 可选，复用或创建的平台运维用户名，默认 `admin`（`console` 角色）                         |
| `ZENTRIX_SEED_ADMIN_NAME`        | 可选，显示名，≤80 字符                                                                   |
| `ZENTRIX_SEED_ADMIN_PASSWORD`    | 可选，8-256 字符；提供时确保/轮换密码，未提供则复用凭据文件或首次创建时随机生成           |
| `ZENTRIX_SEED_ENV_IMAGE_DIGEST`  | 可选，注册缺失环境时写入的 runner 镜像 `sha256:<64 hex>`                                 |

## 2. Supabase 自托管（`/opt/zentrix/supabase/.env`，目标配置）

| 变量                                                                 | 现值 / 要求                                                                           |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `SUPABASE_PUBLIC_URL`                                                | `https://supabase.<domain>`                                                           |
| `API_EXTERNAL_URL`                                                   | `$SUPABASE_PUBLIC_URL/auth/v1`                                                        |
| `SITE_URL`                                                           | 主站正式地址 `https://<domain>`；本地开发为 `http://localhost:3000`                                |
| `ADDITIONAL_REDIRECT_URLS`                                           | 只列实际需要的可信回跳地址，逗号分隔；验证码流程不依赖链接回跳                                        |
| `DISABLE_SIGNUP`                                                     | `false`，开放账户经 API 调用 Auth `signUp`；API 注册限流不等于 Auth 全局限流       |
| `ENABLE_EMAIL_AUTOCONFIRM`                                           | `false`，开放自助注册须确认；统一账户和 Console 人工开户由管理接口直接确认 |
| `POSTGRES_PASSWORD` / `JWT_SECRET` / `ANON_KEY` / `SERVICE_ROLE_KEY` | 由部署侧生成并安全保存，服务密钥不得分发给 Web 项目                        |

按实际 Compose 映射核对 Auth 容器的 SMTP 主机、端口、凭据、发件地址与注册确认模板。邮件须显示 **8 位数字验证码**（模板变量 `{{ .Token }}`，不是只发确认链接），与 `apps/api/src/handlers/auth.ts` 的 `verifyOtp(type=signup)` 一致。应用配置并重建受影响的 Auth 容器后核对生效值；仅修改宿主 `.env` 不会更新既有容器环境。

在可信代理和主站到 API 的链路上核对客户端 IP：`apps/api/src/registration.ts` 取 `x-forwarded-for` 首项，其次 `x-real-ip`，否则共享 `unknown` 桶。注册与重发分别为 5 次/小时/IP；这不是设备限流。

## 3. 执行节点（`/opt/zentrix/executor/.env`）

| 变量                         | 说明                                                             |
| ---------------------------- | ---------------------------------------------------------------- |
| `SUPABASE_URL`               | 必须 HTTPS                                                       |
| `SUPABASE_SERVICE_ROLE_KEY`  | 同上，仅节点本地                                                 |
| `ZENTRIX_EXECUTION_NODE_KEY` | `^[a-z0-9._-]{2,100}$`，与数据库 `execution_nodes.node_key` 一致 |
| `DOCKER_HOST`                | `unix:///run/user/<uid>/docker.sock`（rootless dockerd）         |
| `ZENTRIX_WORKER_CONCURRENCY` | 默认 4 个节点作业槽；不是账号配额。普通每类并发 2，试用运行与检测合计 1          |
| `ZENTRIX_PROBE_IMAGE`        | 可选，attestation 探测镜像，默认 `alpine:3.20`                   |

启动顺序：`node src/preflight.mjs` → `node src/attest.mjs` → `systemctl start zentrix-executor`。

## 4. 反向代理（`/opt/caddy/.env`）

| 变量           | 说明                                                          |
| -------------- | ------------------------------------------------------------- |
| `CF_API_TOKEN` | Cloudflare API Token，供 DNS-01 签发证书；只放在 Caddy 服务端 |

## 5. 不属于 env 但部署时必须做

1. 核对目标库与备份，按顺序应用经审核的 `supabase/migrations/`，本基线到 `20261226140840_atomic_api_writes.sql`。确认角色分离、待注册用户名唯一和原子写入 RPC 均已应用，再部署依赖它们的 API 与 Web。
2. `managed_environments.image_digest` 必须指向节点上真实存在的 runner 镜像（`runner/build.sh` 输出的 `sha256:`）。
3. 若换主机，重跑 `node src/attest.mjs`，`security_attested` 才会置 true。
4. 确认浏览器能访问主站和子站，Web 服务端能访问 API；验证共享 cookie、跨站改密与登出。历史部署曾遇到部分网络域名不可达，切换正式域名前复测。

## 6. 测试环境验收（待执行）

- 从主站开放注册实收邮件，验证重发、错误或过期验证码和成功开户；邮箱登录后激活教师才开始 7 天试用。统一账户用 Key 注册、用户名登录，激活学员时才计次入班。
- 验证第 7/8 名学员边界、移班与停用释放、运行和章节编程检测合计并发 1、滚动 24 小时 10 次、Notebook 单次 15 秒、到期只读。
- 教师端下单，Console（`console`）人工确认及检查订阅；Admin（`admin` + 目标组织 `is_manager`）申请增购和开票，Console 审批。核对组织到期、离组恢复与旧申请降额等场景，勿以页面可打开代替业务验收。
