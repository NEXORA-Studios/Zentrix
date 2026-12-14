import { Toaster } from "@zentrix/ui/components/toast";
import type { CSSProperties } from "react";
import { ThemeProvider } from "@zentrix/app-shell";
import "@zentrix/ui/globals.css";

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    return (
        <html
            lang="zh-CN"
            suppressHydrationWarning
            style={{ "--font-sans": 'Arial, "PingFang SC", "Microsoft YaHei", sans-serif' } as CSSProperties}>
            <body className="font-sans antialiased">
                <ThemeProvider>
                    {children}
                    <Toaster />
                </ThemeProvider>
            </body>
        </html>
    );
}
