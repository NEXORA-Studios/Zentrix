import { LocaleToggle } from "@zentrix/translation/locale-toggle";
import { getTranslations } from "next-intl/server";

import { entryPoints } from "@/lib/entry-points";
import { Brand } from "./brand";
import { ButtonLink } from "./button-link";
import { MobileNav } from "./mobile-nav";

export async function SiteHeader() {
    const t = await getTranslations();

    const nav = [
        { href: "/features", label: t("nav.features") },
        { href: "/pricing", label: t("nav.pricing") },
        { href: "/about", label: t("nav.about") },
    ];

    return (
        <header className="sticky top-0 z-40 w-full border-b border-border/60 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
            <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-2 px-4 sm:px-6">
                <Brand name={t("brand.name")} nameZh={t("brand.nameZh")} />
                <nav className="ms-4 hidden items-center gap-1 md:flex">
                    {nav.map((item) => (
                        <ButtonLink key={item.href} href={item.href} variant="ghost" size="sm">
                            {item.label}
                        </ButtonLink>
                    ))}
                </nav>
                <div className="ms-auto flex items-center gap-2">
                    <LocaleToggle />
                    <ButtonLink href={entryPoints.student} className="hidden sm:inline-flex">
                        {t("nav.entry")}
                    </ButtonLink>
                    <MobileNav />
                </div>
            </div>
        </header>
    );
}
