export const LOCALE_COOKIE = "zentrix-locale";
export const LOCALES = ["zh-CN", "en"] as const;
export type Locale = (typeof LOCALES)[number];

export function isLocale(value: string | undefined): value is Locale {
    return value === "zh-CN" || value === "en";
}

export function resolveLocale(value: string | undefined): Locale {
    return isLocale(value) ? value : "zh-CN";
}
