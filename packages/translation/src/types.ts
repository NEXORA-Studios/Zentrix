// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 NEXORA Studios

import type commonEn from "../messages/common/en.json";
import type moderatorEn from "../messages/moderator/en.json";
import type siteEn from "../messages/site/en.json";
import type studentEn from "../messages/student/en.json";
import type teacherEn from "../messages/teacher/en.json";

type MessageObject = Record<string, unknown>;

/** Recursively merges an app catalog over the shared catalog at the type level. */
export type MergeMessages<Base extends MessageObject, Override extends MessageObject> = {
    [Key in keyof Base | keyof Override]: Key extends keyof Base
        ? Key extends keyof Override
            ? Base[Key] extends MessageObject
                ? Override[Key] extends MessageObject
                    ? MergeMessages<Base[Key], Override[Key]>
                    : Override[Key]
                : Override[Key]
            : Base[Key]
        : Key extends keyof Override
          ? Override[Key]
          : never;
};

export type CommonMessages = typeof commonEn;
export type ModeratorMessages = MergeMessages<CommonMessages, typeof moderatorEn>;
export type SiteMessages = MergeMessages<CommonMessages, typeof siteEn>;
export type StudentMessages = MergeMessages<CommonMessages, typeof studentEn>;
export type TeacherMessages = MergeMessages<CommonMessages, typeof teacherEn>;
