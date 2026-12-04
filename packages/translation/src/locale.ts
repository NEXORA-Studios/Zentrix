// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 NEXORA Studios

/** Cookie that persists the visitor's locale choice across requests. */
export const LOCALE_COOKIE = "zentrix-locale";

export const LOCALES = ["zh-CN", "en"] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "zh-CN";

export function isLocale(value: string | undefined): value is Locale {
    return value === "zh-CN" || value === "en";
}

export function resolveLocale(value: string | undefined): Locale {
    return isLocale(value) ? value : DEFAULT_LOCALE;
}
