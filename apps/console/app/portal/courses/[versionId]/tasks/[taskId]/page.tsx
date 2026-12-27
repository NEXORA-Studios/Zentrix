import { notFound } from "next/navigation";

import { ApiClientError } from "@zentrix/package-api_client";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { ModeratorTaskDetail } from "@/components/moderator-task-detail";
import { requireAdmin } from "@/lib/admin-session";

export default async function ModeratorTaskPage({ params }: { params: Promise<{ versionId: string; taskId: string }> }) {
    const { versionId, taskId } = await params;
    const { api } = await requireAdmin();

    let detail;
    try {
        detail = await api.admin.version(versionId);
    } catch (cause) {
        if (cause instanceof ApiClientError && (cause.status === 404 || cause.code === "not_found")) notFound();
        return (
            <div className="mx-auto w-full px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
                <ToastAlert role="alert" variant="destructive">
                    <AlertTitle>实训暂时无法读取</AlertTitle>
                    <AlertDescription>课程内容读取失败，请稍后刷新重试。</AlertDescription>
                </ToastAlert>
            </div>
        );
    }

    const task = detail.tasks.find((item) => item.id === taskId || item.slug === taskId);
    if (!task) notFound();
    return <ModeratorTaskDetail detail={detail} task={task} />;
}
