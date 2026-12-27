import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ApiClientError } from "@zentrix/package-api_client";
import type { AdminClassList, AdminUserList } from "@zentrix/package-api_client/types";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { ModeratorClassDetail } from "@/components/moderator-class-detail";
import { requireAdmin } from "@/lib/admin-session";

export const metadata: Metadata = { title: "班级详情 · 泽拓计划" };

export default async function ModeratorClassDetailPage({ params }: { params: Promise<{ classId: string }> }) {
    const { classId } = await params;
    const { api } = await requireAdmin();

    let classes: AdminClassList["classes"];
    let users: AdminUserList;
    try {
        const [classData, userData] = await Promise.all([api.admin.classes(), api.admin.users()]);
        classes = classData.classes;
        users = userData;
    } catch (cause) {
        const message =
            cause instanceof ApiClientError && (cause.status === 0 || cause.status >= 500 || cause.code === "unavailable")
                ? "连接管理服务时遇到问题，请稍后刷新重试。"
                : "班级数据暂时无法读取，请稍后刷新重试。";
        return (
            <div className="mx-auto w-full px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
                <ToastAlert role="alert" variant="destructive">
                    <AlertTitle>班级暂时无法读取</AlertTitle>
                    <AlertDescription>{message}</AlertDescription>
                </ToastAlert>
            </div>
        );
    }

    const classItem = classes.find((item) => item.id === classId);
    if (!classItem) notFound();

    return <ModeratorClassDetail classItem={classItem} users={users} />;
}
