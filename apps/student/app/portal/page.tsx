import type { StudentOverview } from "@zentrix/package-api_client/types";
import { ApiClientError } from "@zentrix/package-api_client";
import { StudentHome } from "@/components/student-home";
import { requireStudent } from "@/lib/student-session";

export default async function StudentPortalPage() {
    const { api, profile } = await requireStudent();
    let overview: StudentOverview | null = null;
    let error: string | undefined;

    try {
        overview = await api.student.overview();
    } catch (cause) {
        error =
            cause instanceof ApiClientError && (cause.status === 0 || cause.status >= 500 || cause.code === "unavailable")
                ? "学习内容暂时无法加载，请稍后刷新重试。"
                : "课程、任务和反馈暂时无法读取，请稍后刷新重试。";
    }

    return <StudentHome overview={overview} displayName={profile.display_name} error={error} />;
}
