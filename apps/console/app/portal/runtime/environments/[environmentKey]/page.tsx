import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ApiClientError } from "@zentrix/package-api_client";
import type { AdminRuntime } from "@zentrix/package-api_client/types";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { ModeratorRuntimeEnvironment } from "@/components/moderator-runtime-environment";
import { requireAdmin } from "@/lib/admin-session";

export const metadata: Metadata = { title: "环境详情 · 泽拓计划" };

export default async function ModeratorRuntimeEnvironmentPage({ params }: { params: Promise<{ environmentKey: string }> }) {
    const { environmentKey } = await params;
    const { api } = await requireAdmin();

    let data: AdminRuntime;
    try {
        data = await api.admin.runtime();
    } catch (cause) {
        const message =
            cause instanceof ApiClientError && (cause.status === 0 || cause.status >= 500 || cause.code === "unavailable")
                ? "连接管理服务时遇到问题，请稍后刷新重试。"
                : "环境数据暂时无法读取，请稍后刷新重试。";
        return (
            <div className="mx-auto w-full px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
                <ToastAlert role="alert" variant="destructive">
                    <AlertTitle>环境暂时无法读取</AlertTitle>
                    <AlertDescription>{message}</AlertDescription>
                </ToastAlert>
            </div>
        );
    }

    const environment = data.environments.find((item) => item.environmentKey === environmentKey);
    if (!environment) notFound();

    return <ModeratorRuntimeEnvironment environment={environment} />;
}
