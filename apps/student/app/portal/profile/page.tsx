import type { Metadata } from "next";

import { StudentProfile } from "@/components/student-profile";
import { requireStudent } from "@/lib/student-session";

export const metadata: Metadata = { title: "个人中心 · 泽拓计划" };

export default async function StudentProfilePage() {
    const { api, profile } = await requireStudent();

    let entitlement = null;
    try {
        entitlement = (await api.subscriptions.me()).entitlement;
    } catch {
        entitlement = null;
    }

    return <StudentProfile displayName={profile.display_name} entitlement={entitlement} username={profile.username} />;
}
