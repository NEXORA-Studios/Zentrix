import { notFound } from "next/navigation";

import type { StudentCourseDetail } from "@zentrix/package-api_client/types";
import { ApiClientError } from "@zentrix/package-api_client";
import { ArrowLeft } from "lucide-react";
import StudentLink from "@/components/student-link";
import { Alert, AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { buttonVariants } from "@zentrix/package-shadcn_ui/components/button";
import { StudentCourseDetailPage } from "@/components/student-course-detail";
import { requireStudent } from "@/lib/student-session";

export default async function CourseDetailPage({ params }: { params: Promise<{ offeringId: string }> }) {
    const { offeringId } = await params;
    const { api } = await requireStudent();

    let course: StudentCourseDetail;
    try {
        course = await api.student.course(offeringId);
    } catch (error) {
        if (error instanceof ApiClientError && (error.status === 404 || error.code === "not_found")) notFound();
        return (
            <div className="mx-auto flex w-full flex-col gap-4 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
                <StudentLink
                    className={buttonVariants({ variant: "ghost", className: "min-h-11 w-fit px-2" })}
                    href="/portal/courses">
                    <ArrowLeft aria-hidden="true" data-icon="inline-start" />
                    返回我的课程
                </StudentLink>
                <Alert role="alert" variant="destructive">
                    <AlertTitle>课程内容暂时无法读取</AlertTitle>
                    <AlertDescription>课程信息读取失败，请稍后刷新重试。</AlertDescription>
                </Alert>
            </div>
        );
    }

    return <StudentCourseDetailPage course={course} />;
}
