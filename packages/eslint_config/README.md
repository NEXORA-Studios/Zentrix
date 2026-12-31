# `@zentrix/package-eslint_config`

- `base`：ESLint 10 flat config，扫描 JS、JSX、MJS、CJS、TS、TSX、MTS、CTS；使用 `@eslint/js` 和 `typescript-eslint` 推荐规则、Turbo 环境变量检查及 Prettier 兼容配置。
- `react-internal`：在 base 上增加浏览器环境和 React Hooks 推荐规则。
- `next-js`：在 react-internal 上增加 Next.js 推荐规则和 Core Web Vitals。

`typescript-eslint` 8.77 需要 TypeScript `<6.1` 的编译器 API，因此仅此工具包使用 `catalog:eslint` 的 TypeScript 6.0。业务包继续用 `catalog:typescript` 的 TypeScript 7。当前为语法级规则，不能代替 `tsc`。升级解析器时复查 peerDependencies。

在仓库根目录执行：

```sh
# 检查配置本身、源码匹配、生成目录排除、TSX 解析及规则错误等级
pnpm --filter @zentrix/package-eslint_config lint
# 即使某个包失败也继续检查其他包
pnpm exec turbo run lint --force --continue
# 查看某个文件实际使用的配置
pnpm --dir apps/teacher exec eslint --print-config app/workspace/[workspace]/page.tsx
```

新增工作区需声明共享配置依赖、添加 `eslint.config.js` 和 `lint` 脚本。Turbo 只运行已有的工作区任务。
