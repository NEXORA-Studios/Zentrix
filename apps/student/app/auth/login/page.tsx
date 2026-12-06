import type { Metadata } from "next";

import { AuthCard, AuthLoginForm } from "@zentrix/app-shell";
import { loginAction } from "@/app/actions/auth";
import { authCopy } from "@/lib/auth-copy";

export const metadata: Metadata = { title: `${authCopy.roleLabel}登录 · ZENTRIX` };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
    const { status } = await searchParams;

    return (
        <AuthCard
            title="欢迎回来"
            description={authCopy.loginDescription}
            roleLabel={authCopy.roleLabel}
            footer={authCopy.loginFooter}
            loginHref="/auth/login"
            logoSrc="/images/zentrix-logo.png"
            coverSrc="/images/auth-cover.webp">
            <AuthLoginForm
                action={loginAction}
                registerHref="/auth/register"
                initialStatus={status}
                errors={{
                    invalid: "用户名或密码不正确，请重新输入。",
                    unavailable: "当前无法登录，请稍后重试。",
                    wrongRole: `此账号不属于${authCopy.roleLabel}，请使用对应的账号登录。`,
                }}
            />
        </AuthCard>
    );
}
