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

import { entryPoints } from "@/lib/entry-points";
import { ButtonLink } from "./button-link";

const nav = [
    { href: "/features", label: "功能" },
    { href: "/pricing", label: "许可" },
    { href: "/about", label: "关于" },
];

const entries = [
    { href: entryPoints.student, label: "学员端" },
    { href: entryPoints.teacher, label: "教师端" },
    { href: entryPoints.moderator, label: "管理端" },
];

export function MobileNav() {
    return (
        <Sheet>
            <SheetTrigger render={<Button variant="ghost" size="icon" className="md:hidden" aria-label="打开导航" />}>
                <Menu />
            </SheetTrigger>
            <SheetContent side="right">
                <SheetHeader>
                    <SheetTitle>ZENTRIX</SheetTitle>
                    <SheetDescription>Python 教学平台</SheetDescription>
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
                        进入学员端
                    </ButtonLink>
                </SheetFooter>
            </SheetContent>
        </Sheet>
    );
}
