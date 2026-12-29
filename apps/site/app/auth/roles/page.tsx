import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@zentrix/package-app_shell";
import type { Profile, RolesOverview } from "@zentrix/package-api_client/types";
import { ApiClientError } from "@zentrix/package-api_client";
import { AlertDescription } from "@zentrix/package-shadcn_ui/components/alert";
import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";

import { activateRoleAction, logoutAction } from "@/app/actions/auth";
import { ButtonLink } from "@/components/button-link";
import { createRequestApi } from "@/lib/api";
import { PORTAL_LABELS, portalUrl, roleToPortal } from "@/lib/portals";

export const metadata: Metadata = { title: "选择角色" };

async function confirmOrganizationActivation(confirmation: string) {
    "use server";
    const request = { role: "student" as const, confirmation };
    try {
        await createRequestApi().api.roles.activate(request);
    } catch (error) {
        if (!(error instanceof ApiClientError)) throw error;
        redirect(`/auth/roles?error=${encodeURIComponent(error.message || "角色激活失败，请重试。")}`);
    }
    redirect(portalUrl("student"));
}

function RetryPreview({ message }: { message: string }) {
    return (
        <form action="/auth/roles" method="get" className="flex flex-col gap-2">
            <p role="alert" className="text-sm text-destructive">
                {message}
            </p>
            <Button type="submit" variant="outline" className="min-h-11 w-full">
                重新加载入班信息
            </Button>
        </form>
    );
}

export default async function RolesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
    const { error: errorMessage } = await searchParams;

    let profile: Profile | null;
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
            {loadError ? <RetryPreview message={loadError} /> : null}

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
                                const { confirmation, previewUnavailable } = item as typeof item & {
                                    confirmation?: string;
                                    previewUnavailable?: boolean;
                                };
                                if (item.role === "student" && previewUnavailable) {
                                    return <RetryPreview key={item.role} message={item.detail} />;
                                }
                                const portal = item.role === "student" ? "student" : "teacher";
                                const action =
                                    item.role === "student" && confirmation
                                        ? confirmOrganizationActivation.bind(null, confirmation)
                                        : activateRoleAction;
                                return (
                                    <form key={item.role} action={action} className="flex flex-col gap-2 rounded-lg border p-4">
                                        <input name="role" type="hidden" value={item.role} />
                                        <div>
                                            <p className="text-sm font-medium">
                                                {item.role === "student" ? "激活学员角色" : "激活教师角色"}
                                            </p>
                                            <p className="mt-1 text-sm leading-6 wrap-anywhere whitespace-pre-line text-muted-foreground">
                                                {item.detail}
                                            </p>
                                        </div>
                                        <Button className="min-h-11 w-full" type="submit">
                                            {item.role === "student"
                                                ? "确认入班并激活学员角色"
                                                : `激活并进入${PORTAL_LABELS[portal]}`}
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

            <form action={logoutAction}>
                <Button className="min-h-11 w-full" type="submit" variant="destructive">
                    退出登录
                </Button>
            </form>
        </AuthCard>
    );
}
