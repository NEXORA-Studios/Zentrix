import { getTranslationLocale } from "@zentrix/translation/server";

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    const locale = await getTranslationLocale();

    return (
        <html lang={locale}>
            <body>{children}</body>
        </html>
    );
}
