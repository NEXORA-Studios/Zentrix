import type { Locale } from "@zentrix/app-shell/locale";
import en from "./messages/en.json";

declare module "next-intl" {
    interface AppConfig {
        Locale: Locale;
        Messages: typeof en;
    }
}
