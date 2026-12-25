import { ApiClientError, type TeacherOverview as TeacherOverviewData } from "@zentrix/package-api_client";

import { TeacherOverview } from "@/components/teacher-overview";
import { requireTeacher } from "@/lib/teacher-session";

export default async function TeacherPortalPage() {
    const { api, profile } = await requireTeacher();
    let overview: TeacherOverviewData | null = null;
    let error: string | undefined;

    try {
        overview = await api.teacher.overview();
    } catch (cause) {
        error =
            cause instanceof ApiClientError && (cause.status === 0 || cause.status >= 500 || cause.code === "unavailable")
                ? "连接教学服务时遇到问题，请稍后刷新重试。"
                : "班级、提交与运行状态暂时无法读取，请稍后刷新重试。";
    }

    return <TeacherOverview displayName={profile.display_name} error={error} overview={overview} />;
}
