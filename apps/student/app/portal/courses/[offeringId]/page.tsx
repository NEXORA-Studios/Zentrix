import { notFound } from "next/navigation";

import { ApiClientError } from "@zentrix/package-api_client";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { StudentCourseDetailPage } from "@/components/student-course-detail";
import { requireStudent } from "@/lib/student-session";

export default async function CourseDetailPage({ params }: { params: Promise<{ offeringId: string }> }) {
    const { offeringId } = await params;
    const { api } = await requireStudent();

    try {
        const course = await api.student.course(offeringId);
        return <StudentCourseDetailPage course={course} />;
    } catch (error) {
        if (error instanceof ApiClientError && (error.status === 404 || error.code === "not_found")) notFound();
        return (
            <div className="mx-auto w-full px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
                <ToastAlert role="alert" variant="destructive">
                    <AlertTitle>课程内容暂时无法读取</AlertTitle>
                    <AlertDescription>课程信息读取失败，请稍后刷新重试。</AlertDescription>
                </ToastAlert>
            </div>
        );
    }
}
