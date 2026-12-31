import { workspaceOptions } from "@zentrix/package-api_client/entitlement";
import { siteProfileUrl } from "@zentrix/package-api_client/server";

import { signOutAction } from "@/app/actions/auth";
import { TeacherShell } from "@/components/teacher-shell";
import { requireTeacher } from "@/lib/teacher-session";

export default async function TeacherAccountLayout({ children }: { children: React.ReactNode }) {
    const { profile, workspace, access } = await requireTeacher();
    const directory = access?.directory ?? [];
    const defaultWorkspace =
        directory.find((item) => item.id === "personal")?.id ??
        directory.find((item) => item.portals.includes("teacher"))?.id ??
        workspace;

    return (
        <TeacherShell
            workspace={defaultWorkspace}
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
            ]}>
            {children}
        </TeacherShell>
    );
}
