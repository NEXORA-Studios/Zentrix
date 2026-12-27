import type { Metadata } from "next";
import { ThemeProvider } from "@zentrix/package-app_shell/theme-provider";
import { Toaster } from "@zentrix/package-shadcn_ui/components/toast";

import "./globals.css";

export const metadata: Metadata = {
    title: {
        default: "ZENTRIX · 泽拓计划",
        template: `%s · ZENTRIX`,
    },
    description: "编程教学平台：备课、上课、批改和学情在同一个地方。学员在浏览器里写代码，老师看到可以直接用的反馈和真实进度。",
    applicationName: "ZENTRIX",
    icons: {
        icon: [{ url: "/images/zentrix-logo.png", type: "image/png", sizes: "512x512" }],
    },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    return (
        <html lang="zh-CN" suppressHydrationWarning>
            <body className="min-h-dvh antialiased">
                <ThemeProvider>
                    {children}
                    <Toaster />
                </ThemeProvider>
            </body>
        </html>
    );
}
