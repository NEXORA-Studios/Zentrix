"use client";

import { Button } from "@zentrix/ui/components/button";
import { Moon, Sun } from "lucide-react";
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";
import { useSyncExternalStore, type ReactNode } from "react";
import type { Locale } from "./locale";

export function ThemeProvider({ children }: { children: ReactNode }) {
    return (
        <NextThemesProvider attribute="class" defaultTheme="light" enableSystem={false} storageKey="zentrix-theme">
            {children}
        </NextThemesProvider>
    );
}

const subscribeToHydration = () => () => {};

export function ThemeToggle({ locale }: { locale: Locale }) {
    const { resolvedTheme, setTheme } = useTheme();
    const hydrated = useSyncExternalStore(
        subscribeToHydration,
        () => true,
        () => false
    );
    const isDark = hydrated && resolvedTheme === "dark";
    const label =
        locale === "en"
            ? isDark
                ? "Switch to light theme"
                : "Switch to dark theme"
            : isDark
              ? "切换亮色主题"
              : "切换暗色主题";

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
