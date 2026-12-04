// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 NEXORA Studios

import { cookies } from "next/headers";
import type { AbstractIntlMessages } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { LOCALE_COOKIE, resolveLocale, type Locale } from "../locale";

/** A synchronous or asynchronous loader for one locale's message catalog. */
export type MessageLoader = (locale: Locale) => AbstractIntlMessages | Promise<AbstractIntlMessages>;

/**
 * Builds a next-intl request config that resolves the locale from the
 * `zentrix-locale` cookie and delegates catalog loading to `loadMessages`.
 *
 * The returned function is what `i18n/request.ts` must default-export.
 */
export function createRequestConfig(loadMessages: MessageLoader) {
    return getRequestConfig(async () => {
        const store = await cookies();
        const locale = resolveLocale(store.get(LOCALE_COOKIE)?.value);
        return {
            locale,
            messages: await loadMessages(locale),
        };
    });
}
