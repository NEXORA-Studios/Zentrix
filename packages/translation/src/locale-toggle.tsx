// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 NEXORA Studios

"use client";

import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { useLocale, useTranslations } from "next-intl";
import { LOCALE_COOKIE, type Locale } from "./locale";

export function LocaleToggle() {
    const t = useTranslations("Shell");
    const locale = useLocale();
    const nextLocale: Locale = locale === "zh-CN" ? "en" : "zh-CN";

    function changeLocale() {
        document.cookie = `${LOCALE_COOKIE}=${nextLocale}; path=/; max-age=31536000; SameSite=Lax`;
        window.location.reload();
    }

    return (
        <Button
            aria-label={t("localeSwitch")}
            variant="outline"
            className="min-h-11 min-w-11"
            onClick={changeLocale}
            title={t("localeSwitch")}
            type="button">
            {t("localeLabel")}
        </Button>
    );
}
