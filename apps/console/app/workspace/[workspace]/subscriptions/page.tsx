import type { Metadata } from "next";

import { ApiClientError } from "@zentrix/package-api_client";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { ModeratorSubscriptions } from "@/components/moderator-subscriptions";
import { requireAdmin } from "@/lib/admin-session";

export const metadata: Metadata = { title: "订阅与账单 · 泽拓计划" };

export default async function ModeratorSubscriptionsPage({
    searchParams,
}: {
    searchParams: Promise<{ page?: string; orderPage?: string }>;
}) {
    const [{ page: rawPage, orderPage: rawOrderPage }, { api }] = await Promise.all([searchParams, requireAdmin()]);
    const page = Number(rawPage);
    const orderPage = Number(rawOrderPage);

    let data;
    try {
        data = await api.admin.subscriptions({
            page: Number.isSafeInteger(page) && page > 0 ? page : 1,
            orderPage: Number.isSafeInteger(orderPage) && orderPage > 0 ? orderPage : 1,
        });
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
