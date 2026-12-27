"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ComponentProps } from "react";

/**
 * Shared theme provider for every app.
 * Writes `.dark` on <html> (the token set lives in @zentrix/package-shadcn_ui/globals.css) and follows the system by default.
 */
export function ThemeProvider({ children, ...props }: ComponentProps<typeof NextThemesProvider>) {
    return (
        <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange {...props}>
            {children}
        </NextThemesProvider>
    );
}
