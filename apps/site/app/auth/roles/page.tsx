import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@zentrix/app-shell";
import type { RolesOverview } from "@zentrix/api-client/types";
import { ApiClientError } from "@zentrix/api-client";
import { AlertDescription } from "@zentrix/ui/components/alert";
import { Button } from "@zentrix/ui/components/button";
import { ToastAlert } from "@zentrix/ui/components/toast-alert";

import { activateRoleAction, logoutAction } from "@/app/actions/auth";
import { ButtonLink } from "@/components/button-link";
import { createRequestApi } from "@/lib/api";
import { PORTAL_LABELS, portalUrl, roleToPortal } from "@/lib/portals";

export const metadata: Metadata = { title: "选择角色 · ZENTRIX" };

export default async function RolesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
    const { error: errorMessage } = await searchParams;

    let profile = null;
    try {
        profile = await createRequestApi().profile();
    } catch {
        profile = null;
    }
    if (!profile) redirect("/auth/login");

    let overview: RolesOverview | null = null;
    let loadError: string | undefined;
    try {
        overview = await createRequestApi().api.roles.me();
    } catch (error) {
        loadError =
            error instanceof ApiClientError && (error.status === 0 || error.code === "unavailable")
                ? "连接服务时遇到问题，请稍后刷新重试。"
                : "角色信息暂时无法读取，请稍后刷新重试。";
    }

    return (
        <AuthCard
            title="选择角色"
            description={`当前账号：${profile.display_name}（${profile.username}）`}
            roleLabel="主站"
            footer="激活角色后即可进入对应子站；之后可再次打开此页切换或激活其他角色。"
            loginHref="/"
            logoSrc="/images/zentrix-logo.png"
            coverSrc="/images/auth-cover.webp">
            {errorMessage ? (
                <ToastAlert role="alert" variant="destructive">
                    <AlertDescription>{errorMessage}</AlertDescription>
                </ToastAlert>
            ) : null}
            {loadError ? (
                <ToastAlert role="alert" variant="destructive">
                    <AlertDescription>{loadError}</AlertDescription>
                </ToastAlert>
            ) : null}

            {overview ? (
                <>
                    {overview.activeRoles.length ? (
                        <div className="flex flex-col gap-2">
                            <h2 className="text-sm font-medium">已激活角色</h2>
                            {overview.activeRoles.map((role) => {
                                const portal = roleToPortal(role);
                                if (!portal) return null;
                                return (
                                    <ButtonLink key={role} href={portalUrl(portal)} className="w-full justify-center">
                                        进入{PORTAL_LABELS[portal]}
                                    </ButtonLink>
                                );
                            })}
                        </div>
                    ) : null}

                    {overview.pendingRoles.length ? (
                        <div className="flex flex-col gap-3">
                            <h2 className="text-sm font-medium">待激活角色</h2>
                            {overview.pendingRoles.map((item) => {
                                const portal = item.role === "student" ? "student" : "teacher";
                                return (
                                    <form
                                        key={item.role}
                                        action={activateRoleAction}
                                        className="flex flex-col gap-2 rounded-lg border p-4">
                                        <input name="role" type="hidden" value={item.role} />
                                        <div>
                                            <p className="text-sm font-medium">
                                                {item.role === "student" ? "激活学员角色" : "激活教师角色"}
                                            </p>
                                            <p className="mt-1 text-xs leading-5 text-muted-foreground">{item.detail}</p>
                                        </div>
                                        <Button className="min-h-10 w-full" type="submit">
                                            激活并进入{PORTAL_LABELS[portal]}
                                        </Button>
                                    </form>
                                );
                            })}
                        </div>
                    ) : null}

                    {!overview.activeRoles.length && !overview.pendingRoles.length ? (
                        <p className="text-center text-sm text-muted-foreground">
                            当前账号没有可进入或激活的角色，请联系管理员。
                        </p>
                    ) : null}
                </>
            ) : null}

            <ButtonLink href="/org" className="w-full justify-center" variant="outline">
                组织工作台
            </ButtonLink>

            <form action={logoutAction}>
                <Button className="min-h-11 w-full" type="submit" variant="outline">
                    退出登录
                </Button>
            </form>
        </AuthCard>
    );
}
