import { Inter } from "next/font/google";
import { ThemeProvider } from "@zentrix/app-shell";
import { getTranslationLocale, TranslationProvider } from "@zentrix/translation/server";

import "@zentrix/ui/globals.css";
import "@zentrix/app-shell/styles.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    const locale = await getTranslationLocale();

    return (
        <html lang={locale} suppressHydrationWarning className={`${inter.variable} antialiased`}>
            <body>
                <TranslationProvider>
                    <ThemeProvider>{children}</ThemeProvider>
                </TranslationProvider>
            </body>
        </html>
    );
}
