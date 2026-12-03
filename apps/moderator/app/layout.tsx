import { Inter } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { ThemeProvider } from "@zentrix/app-shell";

import "@zentrix/ui/globals.css";
import "@zentrix/app-shell/styles.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    const [locale, messages] = await Promise.all([getLocale(), getMessages()]);

    return (
        <html lang={locale} suppressHydrationWarning className={`${inter.variable} antialiased`}>
            <body>
                <NextIntlClientProvider messages={messages}>
                    <ThemeProvider>{children}</ThemeProvider>
                </NextIntlClientProvider>
            </body>
        </html>
    );
}
