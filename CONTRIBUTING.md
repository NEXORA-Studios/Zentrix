# 贡献指南

本项目采用双轨许可（见 [docs/licensing.md](./docs/licensing.md)）：

- 公开版本为 [LICENSE](./LICENSE)（AGPL-3.0-only），
- 需要闭源使用的客户单独签署 [LICENSE-COMMERCIAL.md](./LICENSE-COMMERCIAL.md)。

## 提交贡献前

1. 开 Issue 说明意图，避免与正在进行的工作重复。
2. 提交信息使用祈使句，描述"做了什么"，不要混入无关格式化改动。
3. 运行 `pnpm typecheck`、`pnpm lint`、`pnpm build`，以及 `supabase test db` 和
   `pnpm --filter @zentrix/service-executor test`（涉及数据库或执行器时）。

## 贡献者授权（必需）

PR 模板里已内置该声明的粘贴块，提交时勾选确认即可；也可签署单独的 CLA（如贡献平台有）：

```
I confirm that I wrote this contribution, or have the right to submit it, and I
grant NEXORA Studios a perpetual, worldwide, non-exclusive, royalty-free,
irrevocable license to use, reproduce, modify, distribute, sublicense and
relicense this contribution under any license, including the commercial license
in LICENSE-COMMERCIAL.md. I retain copyright in my contribution.
```

没有该声明的 PR 不会被合并。

## 许可证合规（维护者）

代码以 AGPL-3.0-only 公开，同时对闭源客户提供商业许可。两个目标同时成立，依赖就有限制。

**依赖白名单**（引入前确认）：

- 可以直接用：MIT、ISC、BSD-2/3-Clause、Apache-2.0、0BSD、CC0
- 需要评审：LGPL、MPL-2.0（AGPL 兼容，但会带来额外义务）、AGPL-3.0、GPL-3.0
  （会让整个作品变成 copyleft，商业许可无法覆盖这部分代码）
- 不能引入：GPL-2.0-only、SSPL、BUSL、Elastic License、任何"禁止商用/仅限非商业"条款，
  以及没有许可证文件的代码

不要粘贴来源不明的代码。无法确认来源和许可的片段一律不合并。

**SPDX 头**：新增源文件建议加

```ts
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 NEXORA Studios
```

**对外部署时的第 13 条**：只要把修改版作为网络服务提供给用户，就必须让用户能拿到对应源码
——页脚或设置页放一个显眼的 Source 链接，指向公开仓库或源码包。纯内部部署不受此约束。

## 依赖管理（pnpm catalogs）

跨包共用的依赖版本统一写在 [pnpm-workspace.yaml](./pnpm-workspace.yaml) 的 `catalogs:`
里，并按「必须同步升级」的耦合关系分组；`package.json` 用 `catalog:<组名>` 引用：

```json
{
    "dependencies": { "react": "catalog:react", "next": "catalog:next" },
    "devDependencies": { "tailwindcss": "catalog:tailwind" }
}
```

现有分组：`react`、`next`、`supabase`、`tailwind`、`eslint`、`babel`、`typescript`、
`prettier`、`turbo`、`markdown`。分组的意义是让"改一个就要一起改"的包在同一个组里，
例如 `next` / `@next/env` / `@next/eslint-plugin-next`、`tailwindcss` /
`@tailwindcss/postcss`、`turbo` / `eslint-plugin-turbo`。

规则：

- 升级共用依赖只改 `pnpm-workspace.yaml` 对应组，然后 `pnpm install`；不要把版本号写回
  各个 `package.json`，否则会重新出现版本漂移。
- 只被单个包使用的依赖才在它自己的 `package.json` 里写版本范围；一旦第二个包用上，
  就搬进 catalog 组。
- 新增分组用于一个新的耦合域；一个包名只能归属一个组，避免两个组给出不同版本。
- 某个包不再共用时，用 `pnpm --filter <pkg> remove <dep>` / `add <dep>@<range>` 操作，
  而不是手工把 `catalog:<group>` 改成具体版本。
- 工作区内部包之间统一用 `workspace:*`（均为私有包，不发布）。
- `peerDependencies` 仍写宽泛范围（如 `react: ">=19.0.0"`），表示允许的宿主范围，
  不用 catalog 锁定。
- 提交前确认 `pnpm install --frozen-lockfile` 通过，锁文件里 `catalogs.<组>` 与各
  importer 的解析版本要同步变更。

## 安全与隐私

不要在 Issue/PR 中粘贴真实学员数据、密钥或生产日志。漏洞请按 [SECURITY.md](SECURITY.md)
私下报告，不要公开披露可利用细节。

