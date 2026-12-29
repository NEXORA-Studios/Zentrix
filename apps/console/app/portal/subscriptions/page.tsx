import type { Metadata } from "next";

import { ApiClientError } from "@zentrix/package-api_client";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { ModeratorSubscriptions } from "@/components/moderator-subscriptions";
import { requireAdmin } from "@/lib/admin-session";

export const metadata: Metadata = { title: "订阅与账单 · 泽拓计划" };

export default async function ModeratorSubscriptionsPage() {
    const { api } = await requireAdmin();

    let data;
    try {
        data = await api.admin.subscriptions();
    } catch (cause) {
        const message =
            cause instanceof ApiClientError && (cause.status === 0 || cause.status >= 500 || cause.code === "unavailable")
                ? "连接管理服务时遇到问题，请稍后刷新重试。"
                : "订阅与订单暂时无法读取，请稍后刷新重试。";
        return (
            <div className="mx-auto w-full px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
                <ToastAlert role="alert" variant="destructive">
                    <AlertTitle>订阅与订单暂时无法读取</AlertTitle>
                    <AlertDescription>{message}</AlertDescription>
                </ToastAlert>
            </div>
        );
    }
    return <ModeratorSubscriptions data={data} />;
}
