import { notFound } from "next/navigation";

import { ApiClientError } from "@zentrix/package-api_client";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { TeacherSubmission } from "@/components/teacher-submission";
import { requireTeacher } from "@/lib/teacher-session";

export default async function TeacherSubmissionPage({ params }: { params: Promise<{ submissionId: string }> }) {
    const { submissionId } = await params;
    const { api } = await requireTeacher();

    try {
        const detail = await api.teacher.submission(submissionId);
        return <TeacherSubmission detail={detail} />;
    } catch (cause) {
        if (cause instanceof ApiClientError && (cause.status === 404 || cause.code === "not_found")) notFound();
        return (
            <div className="mx-auto w-full px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
                <ToastAlert role="alert" variant="destructive">
                    <AlertTitle>提交暂时无法读取</AlertTitle>
                    <AlertDescription>提交内容读取失败，请稍后刷新重试。</AlertDescription>
                </ToastAlert>
            </div>
        );
    }
}
