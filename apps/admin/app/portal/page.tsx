import type { Metadata } from "next";
import type { OrganizationWorkbench as OrganizationWorkbenchData } from "@zentrix/package-api_client/types";
import { ApiClientError } from "@zentrix/package-api_client";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";

import { OrgWorkbench } from "@/components/org-workbench";
import { requireOrgAdmin } from "@/lib/org-session";

export const metadata: Metadata = { title: "组织工作台 · 泽拓计划" };

export default async function OrganizationWorkbenchPage() {
    const { api, profile } = await requireOrgAdmin();
    let data: OrganizationWorkbenchData | null = null;
    let error: string | undefined;

    try {
        data = await api.organization.workbench();
    } catch (cause) {
        error =
            cause instanceof ApiClientError && (cause.status === 0 || cause.status >= 500 || cause.code === "unavailable")
                ? "连接服务时遇到问题，请稍后刷新重试。"
                : "组织信息暂时无法读取，请稍后刷新重试。";
    }

    return (
        <div className="flex w-full flex-col gap-8 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <header className="flex flex-col gap-2">
                <p className="text-sm font-medium text-primary">组织管理端</p>
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">组织工作台</h1>
                <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                    {profile.display_name}（{profile.username}）·
                    查看组织席位、订阅到期日，并作为组织管理员提交席位增购或开票申请。
                </p>
            </header>

            {error || !data ? (
                <ToastAlert role="alert" variant="destructive">
                    <AlertTitle>组织工作台暂时无法读取</AlertTitle>
                    <AlertDescription>{error ?? "请稍后刷新重试。"}</AlertDescription>
                </ToastAlert>
            ) : (
                <OrgWorkbench data={data} />
            )}
        </div>
    );
}
