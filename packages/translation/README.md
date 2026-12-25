# @zentrix/package-translation

统一的多语言（i18n）能力包：基于 `next-intl`，提供共享 + 分应用的消息目录、按 Cookie 解析 locale 的
request 配置、`TranslationProvider` 与 `withTranslation()` Next.js 插件。

## 当前状态

**暂未接入任何应用。** `apps/*` 下的应用目前只支持中文，文案直接硬编码在组件里，不依赖
`next-intl`，也没有 `i18n/request.ts` / `global.d.ts`。

本包整体保留，作为将来恢复多语言时的现成实现。

## 恢复接入的步骤

1. 应用 `package.json` 加回 `@zentrix/package-translation` 与 `next-intl`（`catalog:next`）。
2. 应用下新建 `i18n/request.ts`，默认导出 `@zentrix/package-translation/request/<app>`。
3. `next.config.ts` 用 `withTranslation(nextConfig)` 包装。
4. `app/layout.tsx` 用 `TranslationProvider` 包住内容，`<html lang>` 改回 `getTranslationLocale()`。
5. 新建 `global.d.ts`，为 `next-intl` 注入 `Locale` 与对应 `<App>Messages` 类型。
6. 组件里的中文替换回 `getTranslations()` / `useTranslations()`。

## 目录

- `messages/{common,site,student,teacher,moderator}/{zh-CN,en}.json`：共享与分应用消息目录。
- `src/locale.ts`：locale 常量、Cookie 名、解析回退。
- `src/request/*`：各应用的 request 配置（合并 common + app 目录）。
- `src/server.tsx`：`TranslationProvider`、`getTranslationLocale`。
- `src/plugin.ts`：`withTranslation()`。
- `src/locale-toggle.tsx`：语言切换按钮（当前无应用使用）。
- `src/types.ts`：`Messages` 类型与深度合并类型。
