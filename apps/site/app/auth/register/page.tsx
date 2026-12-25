import type { Metadata } from "next";
import { AuthCard, AuthRegisterForm } from "@zentrix/package-app_shell";
import type { AccountMode } from "@zentrix/package-api_client/types";

import { registerAction } from "@/app/actions/auth";
import { isPortal } from "@/lib/portals";

export const metadata: Metadata = { title: "注册 · ZENTRIX" };

function tabClass(active: boolean) {
    return [
        "flex min-h-10 items-center justify-center rounded-md px-3 text-sm font-medium transition-colors",
        active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
    ].join(" ");
}

export default async function RegisterPage({
    searchParams,
}: {
    searchParams: Promise<{ portal?: string; key?: string; mode?: string }>;
}) {
    const { portal: rawPortal, key, mode: rawMode } = await searchParams;
    const registrationKey = typeof key === "string" ? key.trim().toUpperCase().slice(0, 16) : undefined;
    const portal = isPortal(rawPortal) ? rawPortal : undefined;
    const mode: AccountMode =
        rawMode === "open"
            ? "open"
            : rawMode === "unified"
              ? "unified"
              : registrationKey || portal === "student"
                ? "unified"
                : "open";

    const unifiedHref = `/auth/register?mode=unified${registrationKey ? `&key=${encodeURIComponent(registrationKey)}` : ""}`;
    const openHref = "/auth/register?mode=open";

    return (
        <AuthCard
            title="创建账号"
            description={
                mode === "unified"
                    ? "使用老师提供的注册 Key 创建统一账户，无需邮箱"
                    : "使用自己的邮箱创建开放账户，验证邮箱后获得 7 天标准授权（最多 1 位老师 + 7 名学员）"
            }
            roleLabel={mode === "unified" ? "学员端" : "教师端"}
            footer={
                mode === "unified"
                    ? "统一账户只能通过注册 Key 注册；已有账号请返回登录。"
                    : "开放账户必须填写邮箱且不能填写注册 Key；已有账号请返回登录。"
            }
            loginHref={`/auth/login?mode=${mode}`}
            logoSrc="/images/zentrix-logo.png"
            coverSrc="/images/auth-cover.webp">
            <div role="tablist" aria-label="账户类型" className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
                <a aria-selected={mode === "unified"} className={tabClass(mode === "unified")} href={unifiedHref} role="tab">
                    统一账户
                </a>
                <a aria-selected={mode === "open"} className={tabClass(mode === "open")} href={openHref} role="tab">
                    开放账户
                </a>
            </div>
            {mode === "unified" ? (
                <AuthRegisterForm
                    action={registerAction}
                    defaultRegistrationKey={registrationKey}
                    hiddenFields={[{ name: "mode", value: "unified" }]}
                    loginHref="/auth/login?mode=unified"
                    notice="填写老师发给你的注册 Key，无需邮箱；注册后可直接用用户名登录。"
                    showDisplayName
                    showRegistrationKey
                />
            ) : (
                <AuthRegisterForm
                    action={registerAction}
                    hiddenFields={[{ name: "mode", value: "open" }]}
                    loginHref="/auth/login?mode=open"
                    notice="填写邮箱并完成验证后注册，注册即开通 7 天标准授权。"
                    showDisplayName
                    showEmail
                />
            )}
        </AuthCard>
    );
}
