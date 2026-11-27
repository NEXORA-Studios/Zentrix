"use client";

import { Button } from "@zentrix/ui/components/button";
import type { Locale } from "./locale";
import { LOCALE_COOKIE } from "./locale";

export function LocaleToggle({ locale }: { locale: Locale }) {
    const nextLocale = locale === "zh-CN" ? "en" : "zh-CN";
    const label = locale === "zh-CN" ? "切换到 English" : "Switch to 简体中文";

    function changeLocale() {
        document.cookie = `${LOCALE_COOKIE}=${nextLocale}; path=/; max-age=31536000; SameSite=Lax`;
        window.location.reload();
    }

    return (
        <Button
            aria-label={label}
            variant="outline"
            className="min-h-11 min-w-11"
            onClick={changeLocale}
            title={label}
            type="button">
            {locale === "zh-CN" ? "EN" : "中文"}
        </Button>
    );
}
