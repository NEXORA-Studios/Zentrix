// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 NEXORA Studios

import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import type { ReactNode } from "react";

export { getLocale as getTranslationLocale } from "next-intl/server";

/**
 * Server component that reads the active locale and catalog from the request
 * config and hands them to next-intl's client provider.
 */
export async function TranslationProvider({ children }: { children: ReactNode }) {
    const [locale, messages] = await Promise.all([getLocale(), getMessages()]);

    return (
        <NextIntlClientProvider locale={locale} messages={messages}>
            {children}
        </NextIntlClientProvider>
    );
}
