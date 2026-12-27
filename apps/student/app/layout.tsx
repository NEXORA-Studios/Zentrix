import { Toaster } from "@zentrix/package-shadcn_ui/components/toast";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { ThemeProvider } from "@zentrix/package-app_shell";
import "@zentrix/package-shadcn_ui/globals.css";

export const metadata: Metadata = {
    icons: {
        icon: [{ url: "/images/zentrix-logo.png", type: "image/png", sizes: "512x512" }],
    },
};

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
