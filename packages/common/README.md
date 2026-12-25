# @zentrix/package-common

零依赖的共享配置变量（variables），不含组装好的对象。

- `next-config`：`transpilePackages`、`serverActionsBodySizeLimit` 等原值，
  由各应用在自己的 `next.config.ts` 里挑选并组装成完整配置。

保持本包没有 `dependencies` / `devDependencies`。需要依赖包参与的逻辑
（ESLint 插件、PostCSS、Tailwind）属于各自的 workspace 包。
