import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import type { OrganizationWorkbench as OrganizationWorkbenchData } from "@zentrix/package-api_client/types";
import { ApiClientError } from "@zentrix/package-api_client";
import { Alert, AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { buttonVariants } from "@zentrix/package-shadcn_ui/components/button";

import { workspaceDisabledReason } from "@zentrix/package-api_client/entitlement";
import { siteProfileUrl } from "@zentrix/package-api_client/server";
import { WorkspaceDisabledBanner } from "@zentrix/package-app_shell";
import { AdminShell } from "@/components/admin-shell";
import { WORKSPACE_HEADER, managedOrganizations, selectManagerWorkspace } from "@/lib/workspace";
import { OrgWorkbench } from "@/components/org-workbench";
import { requireOrgAdmin } from "@/lib/org-session";

export const metadata: Metadata = { title: "组织工作台 · 泽拓计划" };

export default async function OrganizationWorkbenchPage({
    searchParams,
}: {
    searchParams: Promise<{
        memberPage?: string | string[];
        memberQuery?: string | string[];
    }>;
}) {
    const { memberPage, memberQuery } = await searchParams;
    const requested = (await headers()).get(WORKSPACE_HEADER) ?? undefined;
    let choices: ReturnType<typeof managedOrganizations> = [];
    let selected: string | undefined;
    const showMembers = memberPage !== undefined || memberQuery !== undefined;
    const { api, profile } = await requireOrgAdmin();
    let data: OrganizationWorkbenchData | null = null;
    let error: string | undefined;
    let redirectTo: string | undefined;

    try {
        choices = managedOrganizations((await api.auth.workspaces()).workspaces);
        const target = selectManagerWorkspace(choices, requested);
        if (target !== null) {
            selected = target;
            const result = await api.organization.workbench({
                organizationId: target?.slice(4),
                memberPage: typeof memberPage === "string" ? Number(memberPage) : undefined,
                memberQuery: typeof memberQuery === "string" ? memberQuery.trim().slice(0, 80) : undefined,
            });
            // Recheck the workbench response in case management changed between requests.
            const ids = new Set(choices.map((choice) => choice.id));
            const actual = `org:${result.organization?.id}`;
            if (result.isManager && ids.has(actual) && (target === undefined || target === actual)) {
                selected = actual;
                data = {
                    ...result,
                    organizations: result.organizations.filter((org) => org.isManager && ids.has(`org:${org.id}`)),
                };
            }
        }
        if (!data) {
            if (requested !== undefined) redirectTo = siteProfileUrl("admin");
            else error = "当前账号没有可管理的组织。";
        }
    } catch (cause) {
        if (cause instanceof ApiClientError && requested !== undefined && [400, 403].includes(cause.status)) {
            redirectTo = siteProfileUrl("admin");
        } else {
            error =
                cause instanceof ApiClientError && (cause.status === 0 || cause.status >= 500 || cause.code === "unavailable")
                    ? "连接服务时遇到问题，请稍后刷新重试。"
                    : "组织信息暂时无法读取，请稍后刷新重试。";
        }
    }
    if (redirectTo) redirect(redirectTo);

    const org = data?.organization;
    const entitlement = choices.find((choice) => choice.id === selected)?.entitlement;
    const disabled = org && (org.readOnly || entitlement?.readOnly || !entitlement);
    const status = org?.readOnly ? (org.status ?? "unsubscribed") : (entitlement?.status ?? "unavailable");

    return (
        <AdminShell profile={profile} workspace={selected} choices={choices}>
            {disabled && (
                <WorkspaceDisabledBanner
                    title={status === "unavailable" ? "组织授权暂时无法确认" : "组织教学服务已停用"}
                    reason={workspaceDisabledReason(status)}>
                    仍可查看成员和申请记录、提交管理申请。如需恢复教学服务，请联系平台管理员。
                </WorkspaceDisabledBanner>
            )}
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
                    <Alert role="alert" variant="destructive">
                        <AlertTitle>组织工作台暂时无法读取</AlertTitle>
                        <AlertDescription>{error ?? "请稍后刷新重试。"}</AlertDescription>
                        {requested !== undefined ? (
                            <a
                                className={buttonVariants({ variant: "outline", className: "min-h-11 w-fit" })}
                                href={siteProfileUrl("admin")}>
                                重新选择组织
                            </a>
                        ) : null}
                    </Alert>
                ) : (
                    <OrgWorkbench key={data.organization?.id} data={data} showMembers={showMembers} />
                )}
            </div>
        </AdminShell>
    );
}
