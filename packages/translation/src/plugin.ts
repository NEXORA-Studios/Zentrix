// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 NEXORA Studios

import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

/**
 * Wraps a Next.js config with the next-intl plugin.
 *
 * The plugin reads the app's `./i18n/request.ts` by default; each app keeps a
 * one-line request file that re-exports its catalog from this package.
 */
export function withTranslation(nextConfig: NextConfig = {}): NextConfig {
    return createNextIntlPlugin()(nextConfig);
}
