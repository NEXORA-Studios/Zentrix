import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard, ChangePasswordForm } from "@zentrix/package-app_shell";
import type { AccountMode } from "@zentrix/package-api_client/types";

import { changePasswordAction } from "@/app/actions/auth";
import { createRequestApi } from "@/lib/api";
import { isPortal, PORTAL_LABELS } from "@/lib/portals";

export const metadata: Metadata = { title: "设置新密码 · ZENTRIX" };

export default async function ChangePasswordPage({
    searchParams,
}: {
    searchParams: Promise<{ portal?: string; mode?: string }>;
}) {
    const { portal: rawPortal, mode: rawMode } = await searchParams;
    const portal = isPortal(rawPortal) ? rawPortal : undefined;
    const mode: AccountMode = rawMode === "open" ? "open" : "unified";

    let profile = null;
    try {
        profile = await createRequestApi().profile();
    } catch {
        profile = null;
    }
    const loginParams = new URLSearchParams({ mode });
    if (portal) loginParams.set("portal", portal);
    const loginHref = `/auth/login?${loginParams.toString()}`;
    if (!profile) redirect(loginHref);

    return (
        <AuthCard
            title="设置新密码"
            description={
                profile.must_change_password
                    ? `首次登录需要修改管理员提供的临时密码${portal ? `（${PORTAL_LABELS[portal]}）` : ""}。`
                    : "为当前账号设置一个新的登录密码。"
            }
            roleLabel={portal ? PORTAL_LABELS[portal] : mode === "open" ? "开放账户" : "主站"}
            footer="修改成功后需要重新登录；请妥善保管新密码。"
            loginHref={loginHref}
            logoSrc="/images/zentrix-logo.png"
            coverSrc="/images/auth-cover.webp">
            <ChangePasswordForm
                action={changePasswordAction}
                hiddenFields={[{ name: "mode", value: mode }, ...(portal ? [{ name: "portal", value: portal }] : [])]}
            />
        </AuthCard>
    );
}
