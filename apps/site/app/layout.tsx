import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { TranslationProvider, getTranslationLocale } from "@zentrix/translation/server";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("meta");

    return {
        title: {
            default: t("title"),
            template: `%s · ZENTRIX`,
        },
        description: t("description"),
        applicationName: "ZENTRIX",
    };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    const [locale, t] = await Promise.all([getTranslationLocale(), getTranslations("Shell")]);

    return (
        <html lang={locale}>
            <body className="min-h-dvh antialiased">
                <TranslationProvider>
                    <a
                        href="#main"
                        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:text-primary-foreground">
                        {t("skip")}
                    </a>
                    <SiteHeader />
                    <main id="main">{children}</main>
                    <SiteFooter />
                </TranslationProvider>
            </body>
        </html>
    );
}
