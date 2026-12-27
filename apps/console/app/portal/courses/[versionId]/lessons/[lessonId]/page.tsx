import { notFound } from "next/navigation";

import { ApiClientError } from "@zentrix/package-api_client";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { ModeratorLessonDetail } from "@/components/moderator-lesson-detail";
import { requireAdmin } from "@/lib/admin-session";

export default async function ModeratorLessonPage({ params }: { params: Promise<{ versionId: string; lessonId: string }> }) {
    const { versionId, lessonId } = await params;
    const { api } = await requireAdmin();

    let detail;
    try {
        detail = await api.admin.version(versionId);
    } catch (cause) {
        if (cause instanceof ApiClientError && (cause.status === 404 || cause.code === "not_found")) notFound();
        return (
            <div className="mx-auto w-full px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
                <ToastAlert role="alert" variant="destructive">
                    <AlertTitle>章节暂时无法读取</AlertTitle>
                    <AlertDescription>课程内容读取失败，请稍后刷新重试。</AlertDescription>
                </ToastAlert>
            </div>
        );
    }

    const lesson = detail.lessons.find((item) => item.id === lessonId || item.slug === lessonId);
    if (!lesson) notFound();
    return <ModeratorLessonDetail detail={detail} lesson={lesson} />;
}
