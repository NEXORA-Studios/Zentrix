import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ApiClientError } from "@zentrix/package-api_client";
import type { AdminOrganizations } from "@zentrix/package-api_client/types";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { ModeratorOrganizationDetail } from "@/components/moderator-organizations";
import { requireAdmin } from "@/lib/admin-session";

export const metadata: Metadata = { title: "组织详情 · 泽拓计划" };

export default async function ModeratorOrganizationDetailPage({ params }: { params: Promise<{ organizationId: string }> }) {
    const { organizationId } = await params;
    const { api } = await requireAdmin();

    let data: AdminOrganizations;
    try {
        data = await api.admin.organizations();
    } catch (cause) {
        const message =
            cause instanceof ApiClientError && (cause.status === 0 || cause.status >= 500 || cause.code === "unavailable")
                ? "连接管理服务时遇到问题，请稍后刷新重试。"
                : "组织数据暂时无法读取，请稍后刷新重试。";
        return (
            <div className="mx-auto w-full px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
                <ToastAlert role="alert" variant="destructive">
                    <AlertTitle>组织暂时无法读取</AlertTitle>
                    <AlertDescription>{message}</AlertDescription>
                </ToastAlert>
            </div>
        );
    }

    const organization = data.organizations.find((item) => item.id === organizationId);
    if (!organization) notFound();

    return <ModeratorOrganizationDetail organization={organization} plans={data.plans} users={data.users} />;
}
