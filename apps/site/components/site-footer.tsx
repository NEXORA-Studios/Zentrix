import { Badge } from "@zentrix/ui/components/badge";
import { Separator } from "@zentrix/ui/components/separator";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { contactEmails, entryPoints } from "@/lib/entry-points";
import { Brand } from "./brand";

export async function SiteFooter() {
    const t = await getTranslations();

    const product = [
        { href: "/features", label: t("nav.features") },
        { href: "/pricing", label: t("nav.pricing") },
        { href: "/about", label: t("nav.about") },
    ];

    const entries = [
        { href: entryPoints.student, label: t("home.entries.student.name") },
        { href: entryPoints.teacher, label: t("home.entries.teacher.name") },
        { href: entryPoints.moderator, label: t("home.entries.moderator.name") },
    ];

    return (
        <footer className="border-t border-border/60 bg-muted/30">
            <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
                <div className="grid gap-8 md:grid-cols-4">
                    <div className="flex flex-col items-start gap-3">
                        <Brand name={t("brand.name")} nameZh={t("brand.nameZh")} />
                        <p className="text-sm text-muted-foreground">{t("footer.tagline")}</p>
                        <Badge variant="outline">{t("footer.status")}</Badge>
                    </div>

                    <nav aria-label={t("footer.product")}>
                        <h2 className="text-sm font-medium">{t("footer.product")}</h2>
                        <ul className="mt-3 flex flex-col gap-2">
                            {product.map((item) => (
                                <li key={item.href}>
                                    <Link
                                        href={item.href}
                                        className="text-sm text-muted-foreground transition-colors hover:text-foreground">
                                        {item.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </nav>

                    <nav aria-label={t("footer.entries")}>
                        <h2 className="text-sm font-medium">{t("footer.entries")}</h2>
                        <ul className="mt-3 flex flex-col gap-2">
                            {entries.map((item) => (
                                <li key={item.href}>
                                    <a
                                        href={item.href}
                                        className="text-sm text-muted-foreground transition-colors hover:text-foreground">
                                        {item.label}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </nav>

                    <div>
                        <h2 className="text-sm font-medium">{t("footer.contact")}</h2>
                        <ul className="mt-3 flex flex-col gap-2">
                            {contactEmails.map((email) => (
                                <li key={email}>
                                    <a
                                        href={`mailto:${email}`}
                                        className="text-sm text-muted-foreground transition-colors hover:text-foreground">
                                        {email}
                                    </a>
                                </li>
                            ))}
                        </ul>
                        <p className="mt-3 text-xs text-muted-foreground">{t("footer.licenseLine")}</p>
                    </div>
                </div>

                <Separator className="my-8" />

                <div className="flex flex-col gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                    <p>{t("footer.rights")}</p>
                    <p>{t("brand.descriptor")}</p>
                </div>
            </div>
        </footer>
    );
}
