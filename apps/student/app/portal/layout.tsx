import type { Metadata } from "next";
import { siteProfileUrl } from "@zentrix/package-api_client/server";
import { PortalShell } from "@zentrix/package-app_shell";
import { AlertTriangle } from "lucide-react";

import { signOutAction } from "@/app/actions/auth";
import { portalMenu } from "@/lib/portal-menu";
import { requireStudent } from "@/lib/student-session";

export const metadata: Metadata = { title: "学员端 · 泽拓计划" };

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
    const { api, profile } = await requireStudent();

    let entitlement = null;
    try {
        entitlement = (await api.subscriptions.me()).entitlement;
    } catch {
        entitlement = null;
    }
    const readOnly = Boolean(entitlement?.readOnly);
    const expiringDays = entitlement?.daysRemaining;

    return (
        <PortalShell
            roleLabel="学员端"
            accountHref={siteProfileUrl("student")}
            logoSrc="/images/zentrix-logo.png"
            menu={portalMenu}
            user={{
                displayName: profile.display_name,
                username: profile.username,
                roleLabel: "学员",
                avatarUrl: profile.avatar_url,
            }}
            signOutAction={signOutAction}>
            {readOnly ? (
                <div
                    className="flex items-center gap-2 border-b border-destructive/30 bg-destructive/10 px-5 py-3 text-sm text-destructive md:px-8"
                    role="status">
                    <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
                    <span>
                        订阅已到期或已暂停，当前账号为只读模式：可查看既有课程与反馈，不能保存或提交作业、运行
                        Notebook。请联系老师或管理员续期（1913532130@qq.com）。
                    </span>
                </div>
            ) : expiringDays !== null && expiringDays !== undefined && expiringDays <= 7 ? (
                <div
                    className="flex items-center gap-2 border-b border-amber-400/40 bg-amber-400/10 px-5 py-3 text-sm text-amber-700 md:px-8 dark:text-amber-200"
                    role="status">
                    <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
                    <span>
                        {entitlement?.status === "trial" ? "试用" : "订阅"}将在 {expiringDays}{" "}
                        天后到期，到期后转为只读；可在个人中心查看授权详情。
                    </span>
                </div>
            ) : null}
            {children}
        </PortalShell>
    );
}
