// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 NEXORA Studios

/**
 * 跨应用共享的 Next.js 配置变量。
 *
 * 这里只提供组装 config 所需的原始值，不组装成完整的 NextConfig 对象；
 * 每个应用在自己的 `next.config.ts` 里按需挑选并组装。
 * 本包刻意保持零依赖。
 */

/** `transpilePackages`：按应用类型划分的变量。 */
export const transpilePackages = {
    /** 学员 / 教师 / 管理三端 */
    roleApps: ["@zentrix/api-client", "@zentrix/translation"],
    /** 官网（site） */
    site: ["@zentrix/translation"],
    /** API 层 */
    api: ["@zentrix/api-client"],
};

/**
 * `allowedDevOrigins`：开发时允许跨设备 / 隧道访问的来源。
 * 只写 hostname，不带协议和端口；换网络后改这里。
 */
export const allowedDevOrigins = ["192.168.3.253"];

/** `experimental.serverActions.bodySizeLimit`：按应用类型划分的变量。 */
export const serverActionsBodySizeLimit = {
    /** 学员 / 教师 / 管理三端 */
    roleApps: "3mb" as const,
    /** API 层（Notebook 提交等大体积表单） */
    api: "12mb" as const,
};
