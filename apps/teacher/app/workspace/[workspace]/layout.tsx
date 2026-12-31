import type { Metadata } from "next";
import { workspaceDisabledReason, workspaceOptions } from "@zentrix/package-api_client/entitlement";
import { siteProfileUrl } from "@zentrix/package-api_client/server";
import { WorkspaceDisabledBanner } from "@zentrix/package-app_shell";
import { TeacherQueryError } from "@/components/teacher-query-error";
import { teacherAuthorization } from "@/lib/workspace";
import { TeacherShell } from "@/components/teacher-shell";
import { AlertTriangle } from "lucide-react";

import { signOutAction } from "@/app/actions/auth";

import { requireTeacher } from "@/lib/teacher-session";

export const metadata: Metadata = { title: "教师端 · 泽拓计划" };

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
    const { profile, workspace, selected, access } = await requireTeacher();
    const directory = access?.directory ?? [];
    const entitlement = directory.find((item) => item.id === (workspace ?? "personal"))?.entitlement;
    const authorization = teacherAuthorization(access, workspace);
    const reason = entitlement
        ? workspaceDisabledReason(entitlement) || "当前工作空间没有有效的教学授权。"
        : "当前没有可用的教学工作空间。";
    const personalUnavailable =
        !workspace && authorization === "enabled" && teacherAuthorization(access, "personal") === "unavailable";
    const expiringDays =
        teacherAuthorization(access, workspace ?? "personal") === "enabled" ? entitlement?.daysRemaining : undefined;

    return (
        <TeacherShell
            workspace={workspace}
            options={workspaceOptions(directory, "teacher")}
            roleLabel="教师端"
            accountHref={siteProfileUrl("teacher")}
            logoSrc="/images/zentrix-logo.png"

            user={{
                displayName: profile.display_name,
                username: profile.username,
                roleLabel: "教师",
                avatarUrl: profile.avatar_url,
            }}
            signOutAction={signOutAction}
            detailLabels={[
                { match: "/courses/", label: "课程编辑器" },
                { match: "/grading/", label: "提交批改" },
            ]}
            accountNotice={
                authorization === "unavailable" || personalUnavailable ? (
                    <div className="px-5 pt-4 md:px-8">
                        <TeacherQueryError title="教学授权暂时无法确认">
                            {personalUnavailable
                                ? "暂时无法确认个人课程库的教学授权。"
                                : "仍可查看已有内容；确认授权前不能修改教学数据。"}
                        </TeacherQueryError>
                    </div>
                ) : authorization === "disabled" ? (
                    <WorkspaceDisabledBanner title="教学功能已停用" reason={reason}>
                        仍可查看已有内容，暂不能新建班级、编辑或批改。
                        {selected?.workspaceType === "organization" ? "请联系组织管理员。" : "请前往「订阅与账单」查看详情。"}
                    </WorkspaceDisabledBanner>
                ) : expiringDays !== null && expiringDays !== undefined && expiringDays <= 7 ? (
                    <div
                        className="flex items-center gap-2 border-b border-amber-400/40 bg-amber-400/10 px-5 py-3 text-sm text-amber-700 md:px-8 dark:text-amber-200"
                        role="status">
                        <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
                        <span>
                            {entitlement?.status === "trial" ? "试用" : "订阅"}将在 {expiringDays} 天后到期，到期后转为只读。
                            {selected?.workspaceType === "organization"
                                ? "请联系组织管理员续期。"
                                : "可在订阅与账单查看授权详情。"}
                        </span>
                    </div>
                ) : null
            }>
            {children}
        </TeacherShell>
    );
}
