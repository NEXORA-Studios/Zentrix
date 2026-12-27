# 泽拓计划

**[English](README.en.md)** · 中文

面向培训班的 Python 教学平台：图文课程、章节检测、Notebook 实训（在线运行 + 公开/隐藏测试）、
教师评分与审核、平台治理。四个业务端共用一个自托管 Supabase，代码执行跑在独立的
rootless 沙箱节点上；官网单独部署。

- **官网/主站** `apps/site` — 宣传页、四端入口与统一认证（登录/注册/改密，端口 3000）
- **学员端** `apps/student` — 班级课程、章节检测、Notebook 编辑、一次性运行、提交与反馈
- **教师端** `apps/teacher` — 课程草稿/版本、班级安排、进度、批改与审核
- **组织管理端** `apps/admin` — 组织工作台（席位、订阅到期日、成员、席位增购/开票申请）
- **平台运维端** `apps/console` — 全平台账号与班级、订阅与组织、课程审核、运行环境与执行节点、审计
- **执行器** `services/executor` — 测试队列 + 一次性运行队列，rootless Docker + seccomp 沙箱

## 状态

| 部分                            | 状态                                                     |
| ------------------------------- | -------------------------------------------------------- |
| 四端业务、Auth、RLS、Storage    | 已实现，本地与 staging 通过                              |
| 自动测试执行、一次性运行队列    | 已实现，staging 实测通过（8 人并发、上限 4）             |
| 隐藏 pytest 用例                | **暂停**：无法在同一容器内对学员代码保密，提交时直接拒绝 |
| 恶意代码逃逸测试、30 人在线验收 | 未完成                                                   |
| 生产试用                        | **未开放**                                               |

执行相关的安全与容量门槛见 [PLAN.md](PLAN.md) 第 7、9 节；未通过前不要对外招生。

## 架构

```text
浏览器
  └─ Vercel：site / student / teacher / admin / console / api（Next.js 16 App Router）
       ├─ apps/api：唯一持有 service-role 的应用层入口（账号管理/审计/入队/执行闸）
       ├─ 自托管 Supabase（Docker）：Auth、Postgres 17、PostgREST、Storage、Envoy
       └─ 执行节点（rootless Docker）：一次性沙箱、自动测试 worker
            └─ 仅经 service-role RPC 领取任务并回传结构化结果
```

浏览器不直连数据库：鉴权、查询和写入都走 Server Action → `apps/api`（HTTP + JWT 透传）→ RLS/RPC。

## 仓库结构

| 路径                                                      | 内容                                                             |
| --------------------------------------------------------- | ---------------------------------------------------------------- |
| `apps/site`                                               | 官网、四端入口与统一认证（登录/注册/改密，端口 3000）            |
| `apps/student` `apps/teacher` `apps/admin` `apps/console` | 四个 Next.js 应用（端口 8401 / 8402 / 8403 / 8404）              |
| `apps/api`                                                | API 层（端口 8400）：唯一持有 service-role 的入口                |
| `packages/framework/shadcn-ui`                                             | shadcn/ui 组件库（各端 UI 已移除待重建，见 `apps/*/UI_SPEC.md`） |
| `services/executor`                                       | 执行器：preflight、attestation、sandbox、worker、runner 镜像     |
| `supabase/`                                               | 迁移、pgTAP 测试、示例课程 seed、本地配置                        |
| `docs/`                                                   | 部署环境变量、许可说明                                           |
| `PLAN.md`                                                 | 产品范围、容量基线、验收门槛（唯一决策来源）                     |

## 本地开发

需要 Node ≥ 20.9 和 pnpm 12。开发配置来自根目录 `.env.local`，不自动启动本地 Supabase 容器。

```bash
pnpm install

cp .env.example .env.local                # Web 共享环境（四端 + site）
cp apps/api/.env.example apps/api/.env.local  # API 与运维脚本环境（Supabase 密钥 + DB_URL）
pnpm env:link                             # 把根目录 .env.local 软链接到 Web 各 app

pnpm dev              # SSH 隧道 + site + API + 四端；隧道失败会结束整个 dev task
```

Web 环境文件统一放在仓库根目录：`.env.example` / `.env.local` 供 site 与四个子站共享（`ZENTRIX_*`、`NEXT_PUBLIC_*_URL`），各 Web app 的 `.env.example` 是指向顶层模板的软链接，`.env.local` 由 `pnpm env:link` 分发（真实文件不入库）。API 环境保留在 `apps/api/.env.example` / `apps/api/.env.local`，供 API 与 `scripts/setup/console/*` 使用（含 `pnpm setup:seed` 需要的 `DB_URL`）。

Supabase CLI 仍可用于迁移相关操作。

### 环境变量

| 应用     | 变量                                                                                                                   |
| -------- | ---------------------------------------------------------------------------------------------------------------------- |
| 环境文件 | 统一放在根目录 `.env.example`；各 app 通过软链接共享（`pnpm env:link`）                                                |
| site     | 可选：`NEXT_PUBLIC_STUDENT_URL` / `NEXT_PUBLIC_TEACHER_URL` / `NEXT_PUBLIC_ADMIN_URL` / `NEXT_PUBLIC_CONSOLE_URL`      |
| 四端     | 仅 `ZENTRIX_SITE_URL`、`ZENTRIX_COOKIE_DOMAIN`、`ZENTRIX_API_URL`（不直连 Supabase）                                   |
| API      | `apps/api/.env.local`：`NEXT_PUBLIC_SUPABASE_URL`、`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`、`SUPABASE_SERVICE_ROLE_KEY` |
| 运维脚本 | `pnpm setup:seed` 另用 `DB_URL`，及可选 `ZENTRIX_SEED_ADMIN_USERNAME` / `_NAME` / `_PASSWORD`、`ZENTRIX_SEED_ENV_IMAGE_DIGEST` |

`SUPABASE_SERVICE_ROLE_KEY` 仅用于 `apps/api` 服务端与本地运维脚本，绝不可放进 `NEXT_PUBLIC_*`。
完整清单见 [docs/dev/deployment-env.md](docs/dev/deployment-env.md)。

## 常用命令

```bash
pnpm dev            # site(3000) + API(8400) + 四端(8401/8402/8403/8404)
pnpm build          # 生产构建
pnpm typecheck      # tsc --noEmit
pnpm lint           # eslint
pnpm format         # prettier

supabase test db    # pgTAP：RLS、队列、运行队列、pytest 闸门、提交覆盖（249 项）
supabase db push    # 推送迁移到已连接项目
pnpm setup:seed     # 幂等 seed 远端：console 管理员 + 示例课程 + CSV + 班级/开课 + 环境注册
```

执行器：

```bash
pnpm --filter @zentrix/service-executor check    # 语法检查
pnpm --filter @zentrix/service-executor test     # 26 项：策略、runner 契约、清理、并发
node services/executor/src/preflight.mjs # 节点门槛（失败即拒绝启动）
node services/executor/src/attest.mjs    # 在真实容器里实测隔离并写入认证
```

### 添加 UI 组件

通用组件放在 `packages/framework/shadcn-ui`，各应用共用。Notebook 组件放在 `packages/framework/nteract`，React Bits 组件放在 `packages/framework/react-bits`。

三个目录均可作为 shadcn CLI 的工作目录；各自的 `components.json` 指定组件落点，共用 shadcn/ui 的全局样式。添加 registry 组件时，在对应目录运行 CLI，例如在 `packages/framework/react-bits` 下运行 `pnpm dlx shadcn@latest add @react-bits/JellyRadio-TS-TW --dry-run`。

从 shadcn CLI 添加通用组件：

```bash
cd packages/framework/shadcn-ui
pnpm dlx shadcn@latest add button
```

```tsx
import { Button } from "@zentrix/package-shadcn_ui/components/button";
```

## 执行沙箱

每次运行都是一次性容器：`--network=none`、只读根、`--cap-drop=ALL`、`no-new-privileges`、
seccomp、非 root uid、tmpfs 工作区、CPU/内存/pids/时间/输出配额，结束即销毁。

- 普通运行：256 MiB / 0.25 vCPU / 60 秒
- 自动测试：512 MiB / 0.5 vCPU / 5 分钟，最多 3 并发
- 总数上限由 `execution.concurrent_job_limit` 在领取任务时强制（当前 4）

隔离基线是 rootless + seccomp，**不使用 AppArmor**：rootless Docker 会静默忽略自定义
profile（容器内显示 `runc (unconfined)`），详见
[services/executor/README.md](services/executor/README.md)。

## 已知限制

- 宿主的 cgroup v2 CPU 控制器不生效，`--cpus` 实际不限流，靠并发上限与执行时限兜底
- 隐藏 pytest 用例暂不可用（见上）
- 内置示例课程引用 `python-basic-pytest-v1`，`pnpm setup:seed` 仅在环境缺失时把它注册为 `unverified`
  （不会激活，也不覆盖已有环境）；没有真实 runner 镜像与认证时提交会被拒绝，这是有意的 fail-closed
- 单节点执行，无故障转移

## 文档

| 文档                                                       | 内容                                     |
| ---------------------------------------------------------- | ---------------------------------------- |
| [PLAN.md](PLAN.md)                                         | 范围、角色、容量基线、验收门槛           |
| [docs/dev/deployment-env.md](docs/dev/deployment-env.md)   | 各项目部署所需环境变量                   |
| [docs/licensing.md](docs/licensing.md)                     | 许可范围：免费能做什么、何时需要商业许可 |
| [CONTRIBUTING.md](CONTRIBUTING.md)                         | 贡献流程、再许可声明、依赖许可政策       |
| [SECURITY.md](SECURITY.md)                                 | 漏洞报告流程、威胁模型、自托管加固清单   |
| [services/executor/README.md](services/executor/README.md) | 执行器边界、runner 契约、节点运维        |

## 许可

AGPL-3.0-only，见 [LICENSE](LICENSE)。商业使用需保留修改闭源或只发二进制时，另购商业许可：
见 [LICENSE-COMMERCIAL.md](LICENSE-COMMERCIAL.md)，或联系
[1913532130@qq.com](mailto:1913532130@qq.com) /
[jim.lin@nexora-studios.tech](mailto:jim.lin@nexora-studios.tech)。

对外部署修改版并按 AGPL 第 13 条提供源码入口，是使用本项目的义务之一。
