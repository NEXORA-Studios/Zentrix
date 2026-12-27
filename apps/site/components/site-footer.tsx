import { Separator } from "@zentrix/package-shadcn_ui/components/separator";
import Link from "next/link";

import { contactEmails, entryPoints } from "@/lib/entry-points";
import { Brand } from "./brand";

const product = [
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

export function SiteFooter() {
    return (
        <footer className="border-t border-border/60 bg-muted/30">
            <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
                <div className="grid gap-8 md:grid-cols-4">
                    <div className="flex flex-col items-start gap-3">
                        <Brand name="泽拓计划" nameZh="Project ZENTRIX" separator />
                        <p className="text-sm text-muted-foreground">备课、上课、批改和学情，放在同一个地方。</p>
                    </div>

                    <nav aria-label="产品">
                        <h2 className="text-sm font-medium">产品</h2>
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

                    <nav aria-label="入口">
                        <h2 className="text-sm font-medium">入口</h2>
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
                        <h2 className="text-sm font-medium">联系</h2>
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
                    </div>
                </div>

                <Separator className="my-8" />

                <div className="flex flex-col gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                    <p>© 2026 NEXORA Studios</p>
                    <p>编程教学平台</p>
                </div>
            </div>
        </footer>
    );
}
