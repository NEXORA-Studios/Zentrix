import type { Metadata } from "next";

import { StudentProfile } from "@/components/student-profile";
import { requireStudent } from "@/lib/student-session";

export const metadata: Metadata = { title: "个人中心 · 泽拓计划" };

export default async function StudentProfilePage() {
    const { profile } = await requireStudent();

    return <StudentProfile displayName={profile.display_name} username={profile.username} />;
}
