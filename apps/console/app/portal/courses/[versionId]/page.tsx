import { notFound } from "next/navigation";

import { ApiClientError } from "@zentrix/package-api_client";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { ModeratorVersion } from "@/components/moderator-version";
import { requireAdmin } from "@/lib/admin-session";

export default async function ModeratorVersionPage({ params }: { params: Promise<{ versionId: string }> }) {
    const { versionId } = await params;
    const { api } = await requireAdmin();

    let detail;
    try {
        detail = await api.admin.version(versionId);
    } catch (cause) {
        if (cause instanceof ApiClientError && (cause.status === 404 || cause.code === "not_found")) notFound();
        return (
            <div className="mx-auto w-full px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
                <ToastAlert role="alert" variant="destructive">
                    <AlertTitle>课程版本暂时无法读取</AlertTitle>
                    <AlertDescription>版本内容读取失败，请稍后刷新重试。</AlertDescription>
                </ToastAlert>
            </div>
        );
    }
    return <ModeratorVersion detail={detail} />;
}
