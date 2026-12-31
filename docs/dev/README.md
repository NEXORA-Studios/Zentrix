# ZENTRIX 开发文档

> 面向贡献者与运维的入口。基线与最近核对：HEAD `ff7bacf`（2026-12-30），迁移至 `20261228212511`。仓库不再保留早期规划文档 `PLAN.md`；当前实现、接口与验收状态以下列文档为准。用户向说明见根目录 [README.md](../../README.md)。

## 文档索引

| 文档 | 内容 |
| --- | --- |
| [system-api/README.md](./system-api/README.md) | 系统接口文档总览、关键事实、维护约定 |
| [system-api/architecture.md](./system-api/architecture.md) | 拓扑、应用职责、请求/信任边界、workspace 路由、部署形态 |
| [system-api/auth-and-session.md](./system-api/auth-and-session.md) | 登录、注册、邮箱验证、角色激活、会话与刷新、service_role 边界 |
| [system-api/api-surface.md](./system-api/api-surface.md) | `apps/api` 全部 HTTP 路由与错误约定 |
| [system-api/database.md](./system-api/database.md) | 表、枚举、约束、索引、RLS 与授权 |
| [system-api/rpc-catalog.md](./system-api/rpc-catalog.md) | 全部 `public.*` / `private.*` 函数 |
| [system-api/server-actions.md](./system-api/server-actions.md) | Web 应用 Server Action 清单 |
| [system-api/executor-service.md](./system-api/executor-service.md) | 执行器、队列、沙箱、租约与节点认证 |
| [system-api/storage.md](./system-api/storage.md) | Supabase Storage 桶、路径、策略与签名 URL |
| [system-api/interaction-patterns.md](./system-api/interaction-patterns.md) | 端到端业务流程 |
| [membership-and-registration-prd.md](./membership-and-registration-prd.md) | 会员、注册、试用、套餐、订阅、席位与组织工作台 PRD |
| [platform-alignment-checklist.md](./platform-alignment-checklist.md) | 当前对齐清单、实现/测试状态、剩余缺口与部署验收 |
| [deployment-env.md](./deployment-env.md) | 各项目环境变量、本地命令、seed 与执行节点要求 |

| 额外参考 | 内容 |
| --- | --- |
| [../licensing.md](../licensing.md) | AGPL 与商业许可说明 |
| [../../services/executor/README.md](../../services/executor/README.md) | 执行器运行手册（节点部署、runner 契约、限制） |
| [../../supabase/README.md](../../supabase/README.md) | Seed、迁移与备份恢复记录 |

提交 PR 的许可与依赖政策见 [CONTRIBUTING.md](../../CONTRIBUTING.md)，安全报告见 [SECURITY.md](../../SECURITY.md)。

## 仓库结构

```text
Project ZENTRIX/
├── apps/
│   ├── site/          主站与官网：注册/登录/改密/角色激活、个人中心（3000）
│   ├── student/       学员端（8401）
│   ├── teacher/       教师端（8402）
│   ├── admin/         组织管理端（8403）
│   ├── console/       平台运维端（8404）
│   └── api/           唯一 HTTP 入口与 service_role 持有者（8400）
├── packages/
│   ├── api_client/    HTTP 客户端、Session 刷新、workspace 路径工具、DTO 类型
│   ├── app_shell/     共享工作区壳层、主题/语言控件
│   ├── common/        通用工具
│   ├── translation/   休眠的多语言包（当前未接入应用）
│   ├── framework/     shadcn-ui / nteract / react-bits UI 组件库
│   ├── eslint_config/ typescript_config/  共享工程配置
├── services/executor/ 执行节点 worker、preflight、attestation、沙箱、runner 镜像
├── supabase/          迁移、pgTAP 测试、seed、示例数据、本地配置
├── scripts/           setup/console seed、env 软链接、开发脚本
└── docs/              开发文档与许可说明
```

## 技术栈

- Node `>=26 <27`（`.nvmrc`）、pnpm 12（`packageManager`）、Turborepo。
- Next.js 16（App Router）、React 19、TypeScript、Tailwind CSS 4、shadcn/ui（Base UI）、Lucide。
- 自托管 Supabase：Auth、Postgres 17（RLS + 列级授权 + `security definer`/service_role RPC）、Storage。
- 执行器：Node.js + rootless Docker + seccomp，一次性容器沙箱。
- 部署：六个应用各自独立的 Vercel 项目；执行器运行在专用节点。

```text
浏览器（site/student/teacher/admin/console，共享 zentrix.session cookie）
   → apps/api（唯一 HTTP 入口，持有 Supabase service_role）
       → 自托管 Supabase（Auth / Postgres / Storage）
   → services/executor（service_role 调 executor_* RPC，其他方式不访问数据库）
```

浏览器不直连数据库、不持有任何 Supabase key；详细边界见 [system-api/architecture.md](./system-api/architecture.md)。

## 本地开发

```bash
pnpm install

cp .env.example .env.local                      # Web 共享环境
cp apps/api/.env.example apps/api/.env.local    # API 与运维脚本
pnpm env:link                                   # 把根 .env.local 软链接到五个 Web 应用

pnpm dev        # turbo dev --filter=./apps/*：site(3000)+student(8401)+teacher(8402)+admin(8403)+console(8404)+api(8400)
```

- 本地不自动启动 Supabase 容器；迁移与 pgTAP 使用 Supabase CLI 连接目标项目（`supabase db push --db-url "$DB_URL"`、`supabase test db`）。
- 各 Web 应用 `.env.example` 链接到根模板；`pnpm env:link` 若遇到已存在的真实 `.env.local` 会报错，需自行迁移。API 环境独立放在 `apps/api/.env.local`，包含 `DB_URL` 供 `pnpm setup:seed` 使用。
- 环境变量完整清单与说明见 [deployment-env.md](./deployment-env.md)。`SUPABASE_SERVICE_ROLE_KEY` 只允许出现在 `apps/api`、运维脚本与执行节点，绝不进入 `NEXT_PUBLIC_*`。

### 常用命令

```bash
pnpm build / pnpm lint / pnpm typecheck / pnpm format   # 全仓（turbo）
pnpm dev                                                # 六个应用
pnpm setup:seed                                         # 幂等远端 seed：console 管理员、示例课程、CSV、班级、环境登记
pnpm env:link                                           # 分发根 .env.local
pnpm tool:launch-browser                                # 隔离 Chrome 启动脚本
```

测试：

- Web/API：`apps/*/tests/*.test.mjs`（`node --test`；部分应用的 `lint` 脚本包含测试）。
- 执行器：`pnpm --filter @zentrix/service-executor test`、`check`。
- 数据库：`supabase test db` 执行 `supabase/tests/*.sql`（需本地/目标 Supabase 环境）。
- 本次文档核对时：`pnpm typecheck` 13/13、Web/API `node --test` 127 项、执行器 31 项通过；pgTAP、`build`、`lint` 未运行。状态见 [platform-alignment-checklist.md](./platform-alignment-checklist.md)。

### 数据库与迁移

- 迁移在 `supabase/migrations/`，按时间命名；`supabase/config.toml` 设置 `auto_expose_new_tables = false`，新表必须显式授权。
- `supabase/seed.sql` 与 `scripts/setup/console/src/seed-remote.mjs`（`pnpm setup:seed`）写入示例课程、上传示例 CSV、登记 `python-basic-pytest-v1`（仅 `unverified`，不自动激活）。
- 修改 RPC、表、Server Action 或环境变量时，同步更新对应 `docs/dev/system-api/*.md` 与 `deployment-env.md`（维护约定见 [system-api/README.md](./system-api/README.md)）。
- 权限模型、RLS、工作空间与订阅生命周期细节分别见 [system-api/database.md](./system-api/database.md)、[membership-and-registration-prd.md](./membership-and-registration-prd.md)。

### 执行器

```bash
pnpm --filter @zentrix/service-executor check
pnpm --filter @zentrix/service-executor test
node services/executor/src/preflight.mjs      # 节点体检，失败非零退出
node services/executor/src/attest.mjs         # 在真实容器中测量隔离并上报认证（--dry-run 只测量）
```

沙箱为一次性容器（rootless Docker + seccomp、无网络、只读根、非 root、tmpfs、资源配额），详见 [system-api/executor-service.md](./system-api/executor-service.md) 与 [services/executor/README.md](../../services/executor/README.md)。执行节点与生产试用门槛未全部通过前，不得对外宣称代码运行可用或开放真实学员试用。

### UI 组件开发

- 通用组件在 `packages/framework/shadcn-ui`，Notebook 组件在 `packages/framework/nteract`，装饰/动画组件在 `packages/framework/react-bits`。
- 三个目录各有 `components.json`，使用共享 shadcn/ui 样式；在对应目录运行 shadcn CLI，例如：

```bash
cd packages/framework/shadcn-ui
pnpm dlx shadcn@latest add button
```

```tsx
import { Button } from "@zentrix/package-shadcn_ui/components/button";
```

## 当前状态与验收

- 功能实现、自动化测试与剩余缺口以 [platform-alignment-checklist.md](./platform-alignment-checklist.md) 为准；产品规则与决策见 [membership-and-registration-prd.md](./membership-and-registration-prd.md)。
- **生产试用仍受门槛约束**：执行节点安全认证（含 seccomp/隔离实测）、30 人在线与 8 并发压测、恶意代码逃逸测试、真实环境跨端回归（SMTP、Key 入班、到期只读、订单与席位审批）未全部完成；隐藏 pytest 的当前门禁是节点 `hidden_test_isolation_verified`（见 [system-api/executor-service.md](./system-api/executor-service.md)）。根 README 与 `services/executor/README.md` 中若出现与当前代码不一致的旧表述，以当前代码/迁移和本目录文档为准并及时修订。

## 许可与贡献

- 许可：AGPL-3.0-only；闭源/二进制/SLA 需商业许可，见 [docs/licensing.md](../licensing.md)、[LICENSE](../../LICENSE)、[LICENSE-COMMERCIAL.md](../../LICENSE-COMMERCIAL.md)。
- 贡献流程、CLA 授权声明与依赖许可政策见 [CONTRIBUTING.md](../../CONTRIBUTING.md)；PR 模板包含必需的授权声明。
- 安全漏洞按 [SECURITY.md](../../SECURITY.md) 私下报告，不要在公开 Issue/PR 中包含真实学员数据或密钥。
