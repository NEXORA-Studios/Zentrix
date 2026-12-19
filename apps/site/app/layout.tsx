import { Toaster } from "@zentrix/ui/components/toast";
import { ThemeProvider } from "@zentrix/app-shell/theme-provider";
import type { Metadata } from "next";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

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
                    <a
                        href="#main"
                        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:text-primary-foreground">
                        跳至主要内容
                    </a>
                    <SiteHeader />
                    <main id="main">{children}</main>
                    <SiteFooter />
                    <Toaster />
                </ThemeProvider>
            </body>
        </html>
    );
}
