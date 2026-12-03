"use client";

import { Button } from "@zentrix/ui/components/button";
import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";
import { useSyncExternalStore, type ReactNode } from "react";

export function ThemeProvider({ children }: { children: ReactNode }) {
    return (
        <NextThemesProvider attribute="class" defaultTheme="light" enableSystem={false} storageKey="zentrix-theme">
            {children}
        </NextThemesProvider>
    );
}

const subscribeToHydration = () => () => {};

export function ThemeToggle() {
    const t = useTranslations("Shell");
    const { resolvedTheme, setTheme } = useTheme();
    const hydrated = useSyncExternalStore(
        subscribeToHydration,
        () => true,
        () => false
    );
    const isDark = hydrated && resolvedTheme === "dark";
    const label = isDark ? t("themeToLight") : t("themeToDark");

    return (
        <Button
            aria-label={label}
            variant="outline"
            size="icon"
            className="min-h-11 min-w-11"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            title={label}
            type="button">
            {isDark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
        </Button>
    );
}
