# 部署环境变量清单

按项目列出远端部署需要配置的变量。占位符 `{{...}}` 表示从既有部署中读取，不要写入仓库。

## 1. Web 应用（Vercel，各自独立项目）

三个业务端（student / teacher / moderator）都连**同一个** Supabase 实例，所以这三个值完全相同。
site（官网）不连数据库，只需要可选的三个入口地址。

| 变量                                   | 值                                              | 作用域               | 说明                                    |
| -------------------------------------- | ----------------------------------------------- | -------------------- | --------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | `https://supabase.<domain>`                     | Production + Preview | 浏览器与服务端共用；必须公网 HTTPS 可达 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 节点 `/opt/zentrix/supabase/.env` 的 `ANON_KEY` | Production + Preview | 可公开，进客户端包                      |
| `SUPABASE_SERVICE_ROLE_KEY`            | 同文件的 `SERVICE_ROLE_KEY`                     | Production + Preview | **仅服务端**，绝不能放 `NEXT_PUBLIC_*`  |

| 项目      | 根目录           | 包名                     |
| --------- | ---------------- | ------------------------ |
| site      | `apps/site`      | `@zentrix-app/site`      |
| student   | `apps/student`   | `@zentrix-app/student`   |
| teacher   | `apps/teacher`   | `@zentrix-app/teacher`   |
| moderator | `apps/moderator` | `@zentrix-app/moderator` |

官网可选变量（留空回落到 localhost 开发端口）：

| 变量                         | 值                            |
| ---------------------------- | ----------------------------- |
| `NEXT_PUBLIC_STUDENT_URL`    | `https://student.<domain>`    |
| `NEXT_PUBLIC_TEACHER_URL`    | `https://teacher.<domain>`    |
| `NEXT_PUBLIC_MODERATOR_URL`  | `https://moderator.<domain>`  |

Vercel 设置：Root Directory 选上表目录；打开 "Include files outside the root directory"（依赖 `packages/*` 工作区包）；Install `pnpm install`；Build `pnpm --filter @zentrix-app/<app> build`；Node 24.x。

只有 moderator 额外需要一次性初始化变量（仅执行 bootstrap 脚本时用，不配也能正常跑）：

| 变量                               | 说明                              |
| ---------------------------------- | --------------------------------- |
| `ZENTRIX_BOOTSTRAP_ADMIN_USERNAME` | 首个管理员用户名，3-40 字符，小写 |
| `ZENTRIX_BOOTSTRAP_ADMIN_NAME`     | 显示名，≤80 字符                  |
| `ZENTRIX_BOOTSTRAP_ADMIN_PASSWORD` | 8-256 字符；创建后未写入日志      |

## 2. Supabase 自托管（`/opt/zentrix/supabase/.env`，已在节点上）

| 变量                                                                 | 现值 / 要求                                                    |
| -------------------------------------------------------------------- | -------------------------------------------------------------- |
| `SUPABASE_PUBLIC_URL`                                                | `https://supabase.<domain>`                                    |
| `API_EXTERNAL_URL`                                                   | `$SUPABASE_PUBLIC_URL/auth/v1`                                 |
| `SITE_URL`                                                           | **改成学员端正式域名**（当前错误地指向 Supabase 自身）         |
| `ADDITIONAL_REDIRECT_URLS`                                           | 逗号分隔，加入三端正式域名（当前是 localhost）                 |
| `DISABLE_SIGNUP`                                                     | `true`，账号只由管理员开                                       |
| `ENABLE_EMAIL_AUTOCONFIRM`                                           | `true`，不依赖外部 SMTP                                        |
| `POSTGRES_PASSWORD` / `JWT_SECRET` / `ANON_KEY` / `SERVICE_ROLE_KEY` | 已生成，轮换用 `/opt/zentrix/bin/init-supabase-env.sh --force` |

改完 `SITE_URL` 或 `ADDITIONAL_REDIRECT_URLS` 后重启 `supabase-auth` 容器。

## 3. 执行节点（`/opt/zentrix/executor/.env`）

| 变量                         | 说明                                                             |
| ---------------------------- | ---------------------------------------------------------------- |
| `SUPABASE_URL`               | 必须 HTTPS                                                       |
| `SUPABASE_SERVICE_ROLE_KEY`  | 同上，仅节点本地                                                 |
| `ZENTRIX_EXECUTION_NODE_KEY` | `^[a-z0-9._-]{2,100}$`，与数据库 `execution_nodes.node_key` 一致 |
| `DOCKER_HOST`                | `unix:///run/user/<uid>/docker.sock`（rootless dockerd）         |
| `ZENTRIX_WORKER_CONCURRENCY` | 可选，默认 4；不得超过 `execution.concurrent_job_limit`          |
| `ZENTRIX_PROBE_IMAGE`        | 可选，attestation 探测镜像，默认 `alpine:3.20`                   |

启动顺序：`node src/preflight.mjs` → `node src/attest.mjs` → `systemctl start zentrix-executor`。

## 4. 反向代理（`/opt/caddy/.env`）

| 变量           | 说明                                                          |
| -------------- | ------------------------------------------------------------- |
| `CF_API_TOKEN` | Cloudflare API Token，供 DNS-01 签发证书；只放在 Caddy 服务端 |

## 5. 不属于 env 但部署时必须做

1. 迁移：`supabase db push --db-url "postgresql://postgres:<pwd>@127.0.0.1:5432/postgres?sslmode=disable"`。
2. `managed_environments.image_digest` 必须指向节点上真实存在的 runner 镜像（`runner/build.sh` 输出的 `sha256:`）。
3. 若换主机，重跑 `node src/attest.mjs`，`security_attested` 才会置 true。
4. 公开域名必须能被**用户浏览器**直接访问（当前 `*.yuns-lab.tech` 在部分网络被 SNI 阻断，正式上生产前要确认可达性）。

