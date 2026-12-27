import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BookOpen, BookOpenText, Building2, Server } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/package-shadcn_ui/components/card";
import { ProfileCenter } from "@zentrix/package-app_shell";

import { logoutAction } from "@/app/actions/auth";
import { updateProfileAction } from "@/app/actions/profile";
import { ButtonLink } from "@/components/button-link";
import { EntitlementCard } from "@/components/entitlement-card";
import { createRequestApi } from "@/lib/api";
import { allowedPortals, isPortal, PORTAL_LABELS, portalUrl } from "@/lib/portals";

export const metadata: Metadata = { title: "个人中心" };

const ROLE_LABELS: Record<string, string> = {
    student: "学员",
    teacher: "教师",
    admin: "组织管理员",
    console: "平台运维",
};

const PORTAL_ICONS = {
    student: BookOpen,
    teacher: BookOpenText,
    admin: Building2,
    console: Server,
} as const;

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ portal?: string }> }) {
    const { portal: rawPortal } = await searchParams;
    const portal = isPortal(rawPortal) ? rawPortal : undefined;

    const session = createRequestApi();
    let profile = null;
    try {
        profile = await session.profile();
    } catch {
        profile = null;
    }
    if (!profile) redirect(portal ? `/auth/login?portal=${portal}` : "/auth/login");
    if (profile.must_change_password) {
        redirect(portal ? `/auth/change-password?portal=${portal}` : "/auth/change-password");
    }

    const allowed = allowedPortals(profile);
    const activePortal = portal && allowed.includes(portal) ? portal : undefined;
    const roleLabel = activePortal ? PORTAL_LABELS[activePortal] : (ROLE_LABELS[profile.role] ?? profile.role);

    let entitlement = null;
    try {
        entitlement = (await session.api.subscriptions.me()).entitlement;
    } catch {
        entitlement = null;
    }

    return (
        <ProfileCenter
            action={updateProfileAction}
            backHref={activePortal ? portalUrl(activePortal) : undefined}
            backLabel={activePortal ? `返回${PORTAL_LABELS[activePortal]}` : undefined}
            changePasswordHref={
                activePortal ? `/auth/change-password?portal=${activePortal}` : "/auth/change-password"
            }
            description="管理账号的头像、姓名、登录邮箱或 ID 与安全设置。"
            profile={profile}
            roleLabel={roleLabel}
            signOutAction={logoutAction}>
            {entitlement ? <EntitlementCard detailed={profile.roles.includes("admin")} entitlement={entitlement} /> : null}

            <Card className="gap-0 py-0">
                <CardHeader className="border-b py-5">
                    <CardTitle>可进入的应用</CardTitle>
                    <CardDescription>当前账号已激活的角色与对应入口。</CardDescription>
                </CardHeader>
                <CardContent className="py-5">
                    {allowed.length ? (
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            {allowed.map((item) => {
                                const Icon = PORTAL_ICONS[item];
                                return (
                                    <ButtonLink
                                        className="min-h-11 w-full justify-center"
                                        href={portalUrl(item)}
                                        key={item}
                                        variant="outline">
                                        <Icon aria-hidden="true" data-icon="inline-start" />
                                        进入{PORTAL_LABELS[item]}
                                    </ButtonLink>
                                );
                            })}
                        </div>
                    ) : (
                        <p className="text-sm text-muted-foreground">当前账号还没有已激活的角色。</p>
                    )}
                </CardContent>
            </Card>
        </ProfileCenter>
    );
}
