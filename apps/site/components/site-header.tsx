import Link from "next/link";

import { ThemeToggle } from "@zentrix/package-app_shell/theme-toggle";
import { Avatar, AvatarFallback, AvatarImage } from "@zentrix/package-shadcn_ui/components/avatar";
import { cn } from "@zentrix/package-shadcn_ui/lib/utils";

import type { Profile } from "@zentrix/package-api_client/types";
import { createRequestApi } from "@/lib/api";
import { signupUrl } from "@/lib/entry-points";
import { Brand } from "./brand";
import { ButtonLink } from "./button-link";
import { MobileNav } from "./mobile-nav";

const nav = [
    { href: "/features", label: "功能" },
    { href: "/pricing", label: "价格" },
    { href: "/about", label: "关于" },
];

function initials(name: string) {
    return Array.from(name.trim() || "?")
        .slice(0, 2)
        .join("")
        .toUpperCase();
}

export async function SiteHeader() {
    let profile: Profile | null;
    try {
        profile = await createRequestApi().profile();
    } catch {
        profile = null;
    }

    return (
        <header className="sticky top-0 z-40 w-full border-b border-border/60 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
            <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-2 px-4 sm:px-6">
                <Brand name="泽拓计划" />
                <nav className="ms-4 hidden items-center gap-1 md:flex">
                    {nav.map((item) => (
                        <ButtonLink key={item.href} href={item.href} variant="ghost" size="sm">
                            {item.label}
                        </ButtonLink>
                    ))}
                </nav>
                <div className="ms-auto flex items-center gap-2">
                    <ThemeToggle />
                    {profile ? (
                        <Link
                            className={cn(
                                "hidden h-9 items-center gap-1.5 rounded-full border bg-card ps-1 pe-2.5 text-xs transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:flex"
                            )}
                            href="/profile"
                            title={`@${profile.username}`}>
                            <Avatar className="size-6">
                                {profile.avatar_url ? (
                                    <AvatarImage alt="" className="size-6" src={profile.avatar_url} />
                                ) : null}
                                <AvatarFallback className="bg-primary/15 text-[10px] font-semibold text-primary">
                                    {initials(profile.display_name || profile.username)}
                                </AvatarFallback>
                            </Avatar>
                            <span className="max-w-28 truncate font-medium">{profile.display_name || profile.username}</span>
                            <span className="hidden text-[11px] text-muted-foreground md:inline">@{profile.username}</span>
                        </Link>
                    ) : (
                        <>
                            <ButtonLink href="/auth/login" variant="ghost" size="sm" className="hidden sm:inline-flex">
                                登录
                            </ButtonLink>
                            <ButtonLink href={signupUrl} className="hidden sm:inline-flex">
                                免费试用
                            </ButtonLink>
                        </>
                    )}
                    <MobileNav
                        user={
                            profile
                                ? {
                                      displayName: profile.display_name || profile.username,
                                      username: profile.username,
                                      avatarUrl: profile.avatar_url,
                                  }
                                : null
                        }
                    />
                </div>
            </div>
        </header>
    );
}
