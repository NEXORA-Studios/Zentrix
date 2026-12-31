import { notFound } from "next/navigation";

import type { TeacherSubmissionDetail } from "@zentrix/package-api_client/types";
import { ApiClientError } from "@zentrix/package-api_client";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { TeacherSubmission } from "@/components/teacher-submission";
import { requireTeacher } from "@/lib/teacher-session";
import { teacherAuthorization, teacherClassWorkspaceId } from "@/lib/workspace";

export default async function TeacherSubmissionPage({ params }: { params: Promise<{ submissionId: string }> }) {
    const { submissionId } = await params;
    const { api, access, workspace } = await requireTeacher();

    let detail: TeacherSubmissionDetail;
    try {
        detail = await api.teacher.submission(submissionId);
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

    // Legacy grading URLs may refer to any teaching space; resolve the class before exposing write controls.
    const resourceWorkspace =
        workspace ??
        (await api.teacher
            .classes()
            .then(({ classes }) => {
                const owner = classes.find((item) => item.offerings.some((offering) => offering.id === detail.offeringId));
                return owner && teacherClassWorkspaceId(owner);
            })
            .catch(() => undefined));
    return (
        <TeacherSubmission
            detail={detail}
            readOnly={!resourceWorkspace || teacherAuthorization(access, resourceWorkspace) !== "enabled"}
        />
    );
}
