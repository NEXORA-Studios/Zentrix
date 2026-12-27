import { ApiClientError, type TeacherGradingList } from "@zentrix/package-api_client";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { TeacherGrading } from "@/components/teacher-grading";
import { requireTeacher } from "@/lib/teacher-session";

export default async function TeacherGradingPage() {
    const { api } = await requireTeacher();
    let submissions: TeacherGradingList["submissions"] = [];
    let error: string | undefined;

    try {
        submissions = (await api.teacher.grading()).submissions;
    } catch (cause) {
        error =
            cause instanceof ApiClientError && (cause.status === 0 || cause.status >= 500 || cause.code === "unavailable")
                ? "连接教学服务时遇到问题，请稍后刷新重试。"
                : "提交列表暂时无法读取，请稍后刷新重试。";
    }

    if (error) {
        return (
            <div className="mx-auto w-full px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
                <ToastAlert role="alert" variant="destructive">
                    <AlertTitle>提交列表暂时无法读取</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </ToastAlert>
            </div>
        );
    }

    return <TeacherGrading submissions={submissions} />;
}
