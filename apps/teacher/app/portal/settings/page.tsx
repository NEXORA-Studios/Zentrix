import type { Metadata } from "next";

import type { Entitlement, PaymentOrder, Plan } from "@zentrix/package-api_client/types";
import { ApiClientError } from "@zentrix/package-api_client";
import { signOutAction } from "@/app/actions/auth";
import { AccountSettings } from "@/components/account-settings";
import { SubscriptionSettings } from "@/components/subscription-settings";
import { requireTeacher } from "@/lib/teacher-session";

export const metadata: Metadata = { title: "个人设置 · 泽拓计划" };

export default async function TeacherSettingsPage() {
    const { api, profile } = await requireTeacher();

    let subscription: { entitlement: Entitlement; plans: Plan[]; orders: PaymentOrder[] } | undefined;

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
    }

    return (
        <AccountSettings
            description="查看教师账号信息、订阅授权，或安全退出当前会话。"
            displayName={profile.display_name}
            roleLabel="教师"
            signOutAction={signOutAction}
            username={profile.username}>
            {subscription ? (
                <SubscriptionSettings
                    entitlement={subscription.entitlement}
                    orders={subscription.orders}
                    plans={subscription.plans}
                />
            ) : null}
        </AccountSettings>
    );
}
