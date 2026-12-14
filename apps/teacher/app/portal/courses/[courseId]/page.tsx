import { notFound } from "next/navigation";

import { ApiClientError } from "@zentrix/api-client";
import { ToastAlert } from "@zentrix/ui/components/toast-alert";
import { AlertDescription, AlertTitle } from "@zentrix/ui/components/alert";
import { TeacherCoursePage } from "@/components/teacher-course-page";
import { requireTeacher } from "@/lib/teacher-session";

export default async function TeacherCourseDetailPage({ params }: { params: Promise<{ courseId: string }> }) {
    const { courseId } = await params;
    const { api } = await requireTeacher();

    try {
        const detail = await api.teacher.course(courseId);
        return <TeacherCoursePage detail={detail} />;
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
}
