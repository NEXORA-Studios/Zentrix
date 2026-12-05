import type { Metadata } from "next";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

import "./globals.css";

export const metadata: Metadata = {
    title: {
        default: "ZENTRIX · 泽拓计划",
        template: `%s · ZENTRIX`,
    },
    description: "面向培训班的 Python 教学平台：图文课程、章节检测、Notebook 实训、教师评分与平台治理，整套系统自托管。",
    applicationName: "ZENTRIX",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    return (
        <html lang="zh-CN">
            <body className="min-h-dvh antialiased">
                <a
                    href="#main"
                    className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:text-primary-foreground">
                    跳至主要内容
                </a>
                <SiteHeader />
                <main id="main">{children}</main>
                <SiteFooter />
            </body>
        </html>
    );
}
