"use client";

import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

/** Icon button that flips between the light and dark token sets. Renders correctly before hydration. */
export function ThemeToggle({ className }: { className?: string }) {
    const { resolvedTheme, setTheme } = useTheme();

    return (
        <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="切换深浅色"
            title="切换深浅色"
            className={className}
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
            <Sun className="size-4 transition-transform dark:scale-0 dark:rotate-90" />
            <Moon className="absolute size-4 scale-0 rotate-90 transition-transform dark:scale-100 dark:rotate-0" />
        </Button>
    );
}
