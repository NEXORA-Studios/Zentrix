import type { Metadata } from "next";

import { AuthCard, AuthRegisterForm } from "@zentrix/app-shell";
import { authCopy } from "@/lib/auth-copy";

export const metadata: Metadata = { title: `${authCopy.roleLabel}注册 · ZENTRIX` };

export default function RegisterPage() {
    return (
        <AuthCard
            title="创建账号"
            description={`注册 ZENTRIX ${authCopy.roleLabel}账号。`}
            roleLabel={authCopy.roleLabel}
            footer="暂未开放自主注册，请联系管理员获取账号。"
            loginHref="/auth/login"
            logoSrc="/images/zentrix-logo.png"
            coverSrc="/images/auth-cover.webp">
            <AuthRegisterForm
                loginHref="/auth/login"
                notice={`${authCopy.roleLabel}账号由管理员统一开通。如需账号，请联系管理员。`}
            />
        </AuthCard>
    );
}
