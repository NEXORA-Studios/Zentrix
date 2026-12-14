import type { Metadata } from "next";
import { PortalShell } from "@zentrix/app-shell";

import { signOutAction } from "@/app/actions/auth";
import { portalMenu } from "@/lib/portal-menu";
import { requireTeacher } from "@/lib/teacher-session";

export const metadata: Metadata = { title: "教师端 · 泽拓计划" };

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
    const { profile } = await requireTeacher();

    return (
        <PortalShell
            roleLabel="教师端"
            accountHref="/portal/settings"
            logoSrc="/images/zentrix-logo.png"
            menu={portalMenu}
            user={{ displayName: profile.display_name, username: profile.username, roleLabel: "教师" }}
            signOutAction={signOutAction}
            detailLabels={[
                { match: "/courses/", label: "课程编辑器" },
                { match: "/grading/", label: "提交批改" },
            ]}>
            {children}
        </PortalShell>
    );
}
