/** 平台时区的显示基准；显式传入时区时以调用方为准，保证服务端与客户端渲染一致。 */
export const PLATFORM_TIMEZONE = "Asia/Shanghai";

export function formatDateTime(value: string | null | undefined, timeZone: string = PLATFORM_TIMEZONE): string | null {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    const options: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short" };
    try {
        return new Intl.DateTimeFormat("zh-CN", { ...options, timeZone }).format(date);
    } catch {
        return new Intl.DateTimeFormat("zh-CN", options).format(date);
    }
}

export function formatDate(value: string | null | undefined, timeZone: string = PLATFORM_TIMEZONE): string | null {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    const options: Intl.DateTimeFormatOptions = { dateStyle: "medium" };
    try {
        return new Intl.DateTimeFormat("zh-CN", { ...options, timeZone }).format(date);
    } catch {
        return new Intl.DateTimeFormat("zh-CN", options).format(date);
    }
}
