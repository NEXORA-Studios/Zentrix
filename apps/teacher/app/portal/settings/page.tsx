import type { Metadata } from "next";

import type { Entitlement, PaymentOrder, Plan } from "@zentrix/package-api_client/types";
import { ApiClientError } from "@zentrix/package-api_client";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";

import { SubscriptionSettings } from "@/components/subscription-settings";
import { requireTeacher } from "@/lib/teacher-session";

export const metadata: Metadata = { title: "订阅与账单 · 泽拓计划" };

export default async function TeacherSettingsPage() {
    const { api, profile } = await requireTeacher();

    let subscription: { entitlement: Entitlement; plans: Plan[]; orders: PaymentOrder[] } | undefined;
    let loadError: string | undefined;

    try {
        const [me, plans, orders] = await Promise.all([
            api.subscriptions.me(),
            api.subscriptions.plans(),
            api.subscriptions.orders(),
        ]);
        subscription = {
            entitlement: me.entitlement,
            plans: plans.plans,
            orders: orders.orders,
        };
    } catch (cause) {
        if (!(cause instanceof ApiClientError)) throw cause;
        loadError = "订阅信息暂时无法读取，请稍后刷新重试。";
    }

    return (
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <header className="flex flex-col gap-2">
                <p className="text-sm font-medium text-primary">账号</p>
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">订阅与账单</h1>
                <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                    {profile.display_name}（{profile.username}）· 查看教师账号的订阅授权、到期时间与支付订单。
                </p>
            </header>

            {subscription ? (
                <SubscriptionSettings
                    entitlement={subscription.entitlement}
                    orders={subscription.orders}
                    plans={subscription.plans}
                />
            ) : loadError ? (
                <ToastAlert role="alert" variant="destructive">
                    <AlertTitle>订阅信息暂时无法读取</AlertTitle>
                    <AlertDescription>{loadError}</AlertDescription>
                </ToastAlert>
            ) : null}
        </div>
    );
}
