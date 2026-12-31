import { ApiClientError } from "@zentrix/package-api_client";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { ModeratorCourses } from "@/components/moderator-courses";
import { requireAdmin } from "@/lib/admin-session";

export default async function ModeratorCoursesPage({
    searchParams,
}: {
    searchParams: Promise<{ page?: string; reviewPage?: string }>;
}) {
    const [{ page: rawPage, reviewPage: rawReviewPage }, { api }] = await Promise.all([searchParams, requireAdmin()]);
    const page = Number(rawPage);
    const reviewPage = Number(rawReviewPage);

    let data;
    try {
        data = await api.admin.courses({
            page: Number.isSafeInteger(page) && page > 0 ? page : 1,
            reviewPage: Number.isSafeInteger(reviewPage) && reviewPage > 0 ? reviewPage : 1,
        });
    } catch (cause) {
        const message =
            cause instanceof ApiClientError && (cause.status === 0 || cause.status >= 500 || cause.code === "unavailable")
                ? "连接管理服务时遇到问题，请稍后刷新重试。"
                : "课程审核数据暂时无法读取，请稍后刷新重试。";
        return (
            <div className="mx-auto w-full px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
                <ToastAlert role="alert" variant="destructive">
                    <AlertTitle>课程数据暂时无法读取</AlertTitle>
                    <AlertDescription>{message}</AlertDescription>
                </ToastAlert>
            </div>
        );
    }
    return <ModeratorCourses data={data} />;
}
