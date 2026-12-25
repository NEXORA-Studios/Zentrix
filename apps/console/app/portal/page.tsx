import { ApiClientError, type AdminOverview } from "@zentrix/package-api_client";

import { ModeratorOverview } from "@/components/moderator-overview";
import { requireAdmin } from "@/lib/admin-session";

export default async function ModeratorPortalPage() {
    const { api } = await requireAdmin();
    let overview: AdminOverview | null = null;
    let error: string | undefined;

    try {
        overview = await api.admin.overview();
    } catch (cause) {
        error =
            cause instanceof ApiClientError && (cause.status === 0 || cause.status >= 500 || cause.code === "unavailable")
                ? "连接管理服务时遇到问题，请稍后刷新重试。"
                : "平台指标、运行状态与审计记录暂时无法读取，请稍后刷新重试。";
    }

    return <ModeratorOverview error={error} overview={overview} />;
}
