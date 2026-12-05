import { Badge } from "@zentrix/ui/components/badge";
import { Separator } from "@zentrix/ui/components/separator";
import Link from "next/link";

import { contactEmails, entryPoints } from "@/lib/entry-points";
import { Brand } from "./brand";

const product = [
    { href: "/features", label: "功能" },
    { href: "/pricing", label: "许可" },
    { href: "/about", label: "关于" },
];

const entries = [
    { href: entryPoints.student, label: "学员端" },
    { href: entryPoints.teacher, label: "教师端" },
    { href: entryPoints.moderator, label: "管理端" },
];

export function SiteFooter() {
    return (
        <footer className="border-t border-border/60 bg-muted/30">
            <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
                <div className="grid gap-8 md:grid-cols-4">
                    <div className="flex flex-col items-start gap-3">
                        <Brand name="ZENTRIX" nameZh="泽拓计划" />
                        <p className="text-sm text-muted-foreground">面向培训班的 Python 教学平台，整套系统自托管。</p>
                        <Badge variant="outline">预览版本 · 未开放生产试用</Badge>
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
                        <p className="mt-3 text-xs text-muted-foreground">AGPL-3.0-only</p>
                    </div>
                </div>

                <Separator className="my-8" />

                <div className="flex flex-col gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                    <p>© 2026 NEXORA Studios</p>
                    <p>Python 教学平台</p>
                </div>
            </div>
        </footer>
    );
}
