"use client";

import { Moon, Sun } from "lucide-react";
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";
import type { ReactNode } from "react";
import type { Locale } from "./locale";

export function ThemeProvider({ children }: { children: ReactNode }) {
    return (
        <NextThemesProvider attribute="class" defaultTheme="light" enableSystem={false} storageKey="zentrix-theme">
            {children}
        </NextThemesProvider>
    );
}

export function ThemeToggle({ locale }: { locale: Locale }) {
    const { resolvedTheme, setTheme } = useTheme();
    const isDark = resolvedTheme === "dark";
    const label =
        locale === "en"
            ? isDark
                ? "Switch to light theme"
                : "Switch to dark theme"
            : isDark
              ? "切换亮色主题"
              : "切换暗色主题";

    return (
        <button
            aria-label={label}
            className="z-icon-control"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            title={label}
            type="button">
            {isDark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
        </button>
    );
}
