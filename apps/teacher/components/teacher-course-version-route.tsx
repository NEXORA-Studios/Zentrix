import { notFound } from "next/navigation";

import { ApiClientError } from "@zentrix/package-api_client";
import type { TeacherCourseDetail, TeacherCourseVersionSummary } from "@zentrix/package-api_client/types";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { TeacherCoursePage } from "@/components/teacher-course-page";
import { requireTeacher } from "@/lib/teacher-session";
import { teacherAuthorization } from "@/lib/workspace";

export async function TeacherCourseVersionRoute({
    courseId,
    versionId,
    mode,
}: {
    courseId: string;
    versionId: string;
    mode: "preview" | "edit";
}) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(courseId)) notFound();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(versionId)) notFound();

    const { api, access } = await requireTeacher();
    let detail: TeacherCourseDetail;
    let versions: TeacherCourseVersionSummary[];
    try {
        [detail, { versions }] = await Promise.all([
            api.teacher.course(courseId, versionId),
            api.teacher.courseVersions(courseId),
        ]);
    } catch (cause) {
        if (cause instanceof ApiClientError && (cause.status === 404 || cause.code === "not_found")) notFound();
        return (
            <div className="mx-auto w-full px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
                <ToastAlert role="alert" variant="destructive">
                    <AlertTitle>课程资料暂时无法读取</AlertTitle>
                    <AlertDescription>课程内容读取失败，请稍后刷新重试。</AlertDescription>
                </ToastAlert>
            </div>
        );
    }

    const currentVersion = versions[0];
    const canEdit = currentVersion?.id === versionId && detail.version.status === "draft";
    if (mode === "edit" && !canEdit) notFound();
    const canWrite = teacherAuthorization(access, "personal") === "enabled";
    return <TeacherCoursePage detail={detail} versions={versions} mode={mode} canWrite={canWrite} />;
}
