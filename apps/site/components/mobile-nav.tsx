import { Button } from "@zentrix/ui/components/button";
import { Separator } from "@zentrix/ui/components/separator";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from "@zentrix/ui/components/sheet";
import { Menu } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { entryPoints } from "@/lib/entry-points";
import { ButtonLink } from "./button-link";

export async function MobileNav() {
    const t = await getTranslations();

    const nav = [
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
        <Sheet>
            <SheetTrigger render={<Button variant="ghost" size="icon" className="md:hidden" aria-label={t("nav.menu")} />}>
                <Menu />
            </SheetTrigger>
            <SheetContent side="right">
                <SheetHeader>
                    <SheetTitle>{t("brand.name")}</SheetTitle>
                    <SheetDescription>{t("brand.descriptor")}</SheetDescription>
                </SheetHeader>
                <nav className="flex flex-col gap-1 px-4">
                    {nav.map((item) => (
                        <ButtonLink key={item.href} href={item.href} variant="ghost" className="justify-start">
                            {item.label}
                        </ButtonLink>
                    ))}
                    <Separator className="my-2" />
                    {entries.map((item) => (
                        <ButtonLink key={item.href} href={item.href} variant="ghost" className="justify-start">
                            {item.label}
                        </ButtonLink>
                    ))}
                </nav>
                <SheetFooter>
                    <ButtonLink href={entryPoints.student} className="w-full">
                        {t("nav.entry")}
                    </ButtonLink>
                </SheetFooter>
            </SheetContent>
        </Sheet>
    );
}
