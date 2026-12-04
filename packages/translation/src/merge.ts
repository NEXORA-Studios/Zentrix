// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 NEXORA Studios

import type { MergeMessages } from "./types";

type MessageObject = Record<string, unknown>;

function isMessageObject(value: unknown): value is MessageObject {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Deep-merges an app-specific catalog over the shared catalog.
 *
 * Common leaves are removed from app catalogs when splitting, so the two
 * catalogs only overlap at namespace level (e.g. `login`); nested objects are
 * merged and leaves from `override` win.
 */
export function mergeMessages<Base extends MessageObject, Override extends MessageObject>(
    base: Base,
    override: Override
): MergeMessages<Base, Override> {
    const result: MessageObject = { ...base };

    for (const [key, value] of Object.entries(override)) {
        const current = result[key];
        result[key] = isMessageObject(current) && isMessageObject(value) ? mergeMessages(current, value) : value;
    }

    return result as MergeMessages<Base, Override>;
}
