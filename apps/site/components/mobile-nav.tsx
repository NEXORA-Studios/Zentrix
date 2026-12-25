import { Button } from "@zentrix/package-ui/components/button";
import { Separator } from "@zentrix/package-ui/components/separator";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from "@zentrix/package-ui/components/sheet";
import { Menu } from "lucide-react";

import { entryPoints, signupUrl } from "@/lib/entry-points";
import { ButtonLink } from "./button-link";

const nav = [
    { href: "/features", label: "功能" },
    { href: "/pricing", label: "价格" },
    { href: "/about", label: "关于" },
];

const entries = [
    { href: entryPoints.student, label: "学员端" },
    { href: entryPoints.teacher, label: "教师端" },
    { href: entryPoints.admin, label: "组织管理端" },
    { href: entryPoints.console, label: "平台运维端" },
];

export function MobileNav() {
    return (
        <Sheet>
            <SheetTrigger render={<Button variant="ghost" size="icon" className="md:hidden" aria-label="打开导航" />}>
                <Menu />
            </SheetTrigger>
            <SheetContent side="right">
                <SheetHeader>
                    <SheetTitle>泽拓计划</SheetTitle>
                    <SheetDescription>编程教学平台</SheetDescription>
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
                    <ButtonLink href="/auth/login" variant="outline" className="w-full">
                        登录
                    </ButtonLink>
                    <ButtonLink href={signupUrl} className="w-full">
                        免费注册试用
                    </ButtonLink>
                </SheetFooter>
            </SheetContent>
        </Sheet>
    );
}
