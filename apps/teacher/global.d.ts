import type { Locale } from "@zentrix/translation/locale";
import type { TeacherMessages } from "@zentrix/translation/types";

declare module "next-intl" {
    interface AppConfig {
        Locale: Locale;
        Messages: TeacherMessages;
    }
}
