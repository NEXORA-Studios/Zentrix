import type { Metadata } from "next";
import { PortalShell } from "@zentrix/app-shell";

import { signOutAction } from "@/app/actions/auth";
import { portalMenu } from "@/lib/portal-menu";
import { requireStudent } from "@/lib/student-session";

export const metadata: Metadata = { title: "学员端 · 泽拓计划" };

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
    const { profile } = await requireStudent();

    return (
        <PortalShell
            roleLabel="学员端"
            accountHref="/portal/profile"
            logoSrc="/images/zentrix-logo.png"
            menu={portalMenu}
            user={{ displayName: profile.display_name, username: profile.username, roleLabel: "学员" }}
            signOutAction={signOutAction}>
            {children}
        </PortalShell>
    );
}
