import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard, AuthLoginForm } from "@zentrix/package-app_shell";
import type { AccountMode, Profile } from "@zentrix/package-api_client/types";
import { AlertDescription } from "@zentrix/package-shadcn_ui/components/alert";
import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";

import { loginAction, logoutAction } from "@/app/actions/auth";
import { ButtonLink } from "@/components/button-link";
import { createRequestApi } from "@/lib/api";
import { allowedPortals, isPortal, PORTAL_LABELS, portalUrl } from "@/lib/portals";

export const metadata: Metadata = { title: "登录" };

function tabClass(active: boolean) {
    return [
        "flex min-h-10 items-center justify-center rounded-md px-3 text-sm font-medium transition-colors",
        active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
    ].join(" ");
}

export default async function LoginPage({
    searchParams,
}: {
    searchParams: Promise<{ portal?: string; status?: string; mode?: string }>;
}) {
    const { portal: rawPortal, status, mode: rawMode } = await searchParams;
    const portal = isPortal(rawPortal) ? rawPortal : undefined;
    const mode: AccountMode = rawMode === "open" ? "open" : "unified";

    let profile: Profile | null;
    try {
        profile = await createRequestApi().profile();
    } catch {
        profile = null;
    }

    if (profile) {
        const allowed = allowedPortals(profile);
        if (!allowed.length) redirect("/auth/roles");
        if (portal && allowed.includes(portal)) redirect(portalUrl(portal));

        const missingPortal = portal && !allowed.includes(portal);
        return (
            <AuthCard
                title={missingPortal ? `当前账号没有${PORTAL_LABELS[portal]}权限` : "选择要进入的端"}
                description={`已登录：${profile.display_name}（${profile.username}）`}
                roleLabel={missingPortal ? PORTAL_LABELS[portal] : "主站"}
                footer="登录后自动进入有权限的子站；也可以在这里退出并切换账号。"
                loginHref="/"
                logoSrc="/images/zentrix-logo.png"
                coverSrc="/images/auth-cover.webp">
                {missingPortal ? (
                    <ToastAlert role="alert" variant="destructive">
                        <AlertDescription>
                            该账号没有{PORTAL_LABELS[portal]}权限。请选择其他入口，或退出后使用对应账号登录。
                        </AlertDescription>
                    </ToastAlert>
                ) : null}
                <div className="flex flex-col gap-2">
                    {allowed.map((item) => (
                        <ButtonLink key={item} href={`/auth/login?portal=${item}`} className="w-full justify-center">
                            进入{PORTAL_LABELS[item]}
                        </ButtonLink>
                    ))}
                </div>
                <ButtonLink href="/profile" className="w-full justify-center" variant="outline">
                    个人中心
                </ButtonLink>
                <ButtonLink href="/auth/roles" className="w-full justify-center" variant="outline">
                    管理角色 / 激活角色
                </ButtonLink>
                <form action={logoutAction}>
                    <Button className="min-h-11 w-full" type="submit" variant="destructive">
                        退出并切换账号
                    </Button>
                </form>
            </AuthCard>
        );
    }

    const modeHref = (nextMode: AccountMode) => {
        const params = new URLSearchParams({ mode: nextMode });
        if (portal) params.set("portal", portal);
        return `/auth/login?${params.toString()}`;
    };
    const registerHref = mode === "open" ? "/auth/register?mode=open" : "/auth/register?mode=unified";

    return (
        <AuthCard
            title="欢迎回来"
            description={
                mode === "open"
                    ? "使用注册邮箱登录开放账户"
                    : portal
                      ? `使用用户名登录统一账户，进入${PORTAL_LABELS[portal]}`
                      : "使用用户名登录统一账户"
            }
            roleLabel={portal ? PORTAL_LABELS[portal] : "主站"}
            footer="统一账户使用用户名登录；开放账户使用注册邮箱登录。忘记密码请联系管理员重置。"
            loginHref="/"
            logoSrc="/images/zentrix-logo.png"
            coverSrc="/images/auth-cover.webp">
            <div role="tablist" aria-label="账户类型" className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
                <a
                    aria-selected={mode === "unified"}
                    className={tabClass(mode === "unified")}
                    href={modeHref("unified")}
                    role="tab">
                    统一账户
                </a>
                <a aria-selected={mode === "open"} className={tabClass(mode === "open")} href={modeHref("open")} role="tab">
                    开放账户
                </a>
            </div>
            <AuthLoginForm
                action={loginAction}
                errors={{
                    invalid: `${mode === "open" ? "邮箱" : "用户名"}或密码不正确，请重新输入。`,
                    unavailable: "当前无法登录，请稍后重试。",
                    wrongRole: `此账号没有${portal ? PORTAL_LABELS[portal] : "对应子站"}权限，请使用对应的账号登录。`,
                }}
                hiddenFields={[{ name: "mode", value: mode }, ...(portal ? [{ name: "portal", value: portal }] : [])]}
                initialStatus={status}
                mode={mode}
                registerHref={registerHref}
            />
            {mode === "open" ? (
                <p className="text-center text-xs text-muted-foreground">
                    没收到确认邮件？<a href="/auth/resend-confirmation">重新发送</a>
                </p>
            ) : null}
            {portal ? <p className="text-center text-xs text-muted-foreground">当前入口：{PORTAL_LABELS[portal]}</p> : null}
        </AuthCard>
    );
}
