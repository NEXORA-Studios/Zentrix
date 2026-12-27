import type { Metadata } from "next";
import { AuthCard } from "@zentrix/package-app_shell";

import { VerifyEmailForm } from "@/components/verify-email-form";

export const metadata: Metadata = { title: "验证邮箱" };

export default async function VerifyEmailPage({
    searchParams,
}: {
    searchParams: Promise<{ email?: string }>;
}) {
    const { email: rawEmail } = await searchParams;
    const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";

    return (
        <AuthCard
            title="验证邮箱"
            description="输入确认邮件中的 8 位验证码，完成开放账户注册"
            roleLabel="开放账户"
            footer="验证成功后，请使用注册邮箱和密码登录。"
            loginHref="/auth/login?mode=open"
            logoSrc="/images/zentrix-logo.png"
            coverSrc="/images/auth-cover.webp">
            <VerifyEmailForm email={email} />
            <p className="text-center text-xs text-muted-foreground">
                没收到邮件？<a href="/auth/resend-confirmation">重新发送确认邮件</a>
            </p>
        </AuthCard>
    );
}
