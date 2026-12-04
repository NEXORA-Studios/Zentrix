// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 NEXORA Studios

import commonEn from "../../messages/common/en.json";
import commonZhCN from "../../messages/common/zh-CN.json";
import en from "../../messages/moderator/en.json";
import zhCN from "../../messages/moderator/zh-CN.json";
import type { Locale } from "../locale";
import { mergeMessages } from "../merge";
import { createRequestConfig } from "./index";

const common = { en: commonEn, "zh-CN": commonZhCN };
const app = { en, "zh-CN": zhCN };

export default createRequestConfig((locale: Locale) => mergeMessages(common[locale], app[locale]));
