import { Inter } from "next/font/google";
import { cookies } from "next/headers";
import { ThemeProvider } from "@zentrix/app-shell";
import { LOCALE_COOKIE, resolveLocale } from "@zentrix/app-shell/locale";

import "@zentrix/ui/globals.css";
import "@zentrix/app-shell/styles.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    const cookieStore = await cookies();
    const locale = resolveLocale(cookieStore.get(LOCALE_COOKIE)?.value);

    return (
        <html lang={locale} suppressHydrationWarning className={`${inter.variable} antialiased`}>
            <body>
                <ThemeProvider>{children}</ThemeProvider>
            </body>
        </html>
    );
}
