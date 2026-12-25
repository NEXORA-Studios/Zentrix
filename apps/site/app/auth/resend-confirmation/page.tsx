import type { Metadata } from "next";
import { AuthCard } from "@zentrix/package-app_shell";

import { ResendConfirmationForm } from "@/components/resend-confirmation-form";

export const metadata: Metadata = { title: "重发确认邮件 · ZENTRIX" };

export default function ResendConfirmationPage() {
    return (
        <AuthCard
            title="重发确认邮件"
            description="开放账户注册后需要完成邮箱验证；如果确认邮件丢失，可以在这里重新发送。"
            roleLabel="主站"
            footer="统一账户无需邮箱确认；收到确认邮件后请点击邮件中的链接，再返回登录并进入角色选择页面。"
            loginHref="/auth/login?mode=open"
            logoSrc="/images/zentrix-logo.png"
            coverSrc="/images/auth-cover.webp">
            <ResendConfirmationForm />
            <p className="text-center text-xs text-muted-foreground">
                <a href="/auth/login?mode=open">返回开放账户登录</a>
            </p>
        </AuthCard>
    );
}
