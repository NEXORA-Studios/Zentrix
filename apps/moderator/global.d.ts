import type { Locale } from "@zentrix/translation/locale";
import type { ModeratorMessages } from "@zentrix/translation/types";

declare module "next-intl" {
    interface AppConfig {
        Locale: Locale;
        Messages: ModeratorMessages;
    }
}
