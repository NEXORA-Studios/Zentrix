import type { Metadata } from "next";

import { signOutAction } from "@/app/actions/auth";
import { AccountSettings } from "@/components/account-settings";
import { requireTeacher } from "@/lib/teacher-session";

export const metadata: Metadata = { title: "个人设置 · 泽拓计划" };

export default async function TeacherSettingsPage() {
    const { profile } = await requireTeacher();

    return (
        <AccountSettings
            description="查看教师账号信息，或安全退出当前会话。"
            displayName={profile.display_name}
            roleLabel="教师"
            signOutAction={signOutAction}
            username={profile.username}
        />
    );
}
