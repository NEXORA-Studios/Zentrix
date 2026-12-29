import type { Metadata } from "next";

import { ApiClientError } from "@zentrix/package-api_client";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { ModeratorClasses } from "@/components/moderator-classes";
import { requireAdmin } from "@/lib/admin-session";
import type { ConsoleClassList } from "@/lib/class-creation";

export const metadata: Metadata = { title: "班级管理 · 泽拓计划" };

export default async function ModeratorClassesPage() {
    const { api } = await requireAdmin();

    let data: ConsoleClassList;
    try {
        data = await api.request<ConsoleClassList>("/v1/admin/classes?includeCreationTeachers=true");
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
    return <ModeratorClasses classes={data.classes} creationTeachers={data.creationTeachers} />;
}
