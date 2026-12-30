import type { Metadata } from "next";
import { workspaceDisabledReason, workspaceOptions } from "@zentrix/package-api_client/entitlement";
import { siteProfileUrl } from "@zentrix/package-api_client/server";
import { PortalShell, WorkspaceDisabledBanner } from "@zentrix/package-app_shell";
import { AlertTriangle } from "lucide-react";

import { signOutAction } from "@/app/actions/auth";
import { portalMenu } from "@/lib/portal-menu";
import { requireStudent } from "@/lib/student-session";
import { portalHref } from "@/lib/workspace";

export const metadata: Metadata = { title: "学员端 · 泽拓计划" };

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
    const { workspace, profile, api, directory } = await requireStudent();
    const choices =
        directory ??
        (await api.auth
            .workspaces()
            .then(({ workspaces }) => workspaces)
            .catch(() => []));
    const menu = portalMenu.map((group) => ({
        ...group,
        children: group.children?.map((item) => ({ ...item, value: portalHref(item.value, workspace?.id) })),
    }));
    const entitlement = workspace?.entitlement;
    const readOnly = Boolean(workspace && !entitlement) || Boolean(entitlement?.readOnly);
    const expiringDays = entitlement?.daysRemaining;

    return (
        <PortalShell
            roleLabel="学员端"
            workspacePicker={{
                current: workspace?.id,
                options: workspaceOptions(choices, "student"),
                fallback: "全部学习空间",
            }}
            homeHref={portalHref("/portal", workspace?.id)}
            accountHref={siteProfileUrl("student", workspace?.id)}
            logoSrc="/images/zentrix-logo.png"
            menu={menu}
            user={{
                displayName: profile.display_name,
                username: profile.username,
                roleLabel: "学员",
                avatarUrl: profile.avatar_url,
            }}
            signOutAction={signOutAction}>
            {readOnly ? (
                <WorkspaceDisabledBanner title="作业提交与运行功能已停用" reason={workspaceDisabledReason(entitlement)}>
                    仍可查看已有课程与反馈，暂不能保存或提交作业、运行
                    Notebook。如需帮助，请联系老师或管理员（1913532130@qq.com）。
                </WorkspaceDisabledBanner>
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
