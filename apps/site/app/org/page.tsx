import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ThemeToggle } from "@zentrix/app-shell";
import type { OrganizationWorkbench as OrganizationWorkbenchData } from "@zentrix/api-client/types";
import { ApiClientError } from "@zentrix/api-client";
import { AlertDescription, AlertTitle } from "@zentrix/ui/components/alert";
import { Button } from "@zentrix/ui/components/button";
import { ToastAlert } from "@zentrix/ui/components/toast-alert";

import { logoutAction } from "@/app/actions/auth";
import { OrgWorkbench } from "@/components/org-workbench";
import { createRequestApi } from "@/lib/api";

export const metadata: Metadata = { title: "组织工作台 · ZENTRIX" };

export default async function OrganizationWorkbenchPage() {
    const session = createRequestApi();
    let profile = null;
    try {
        profile = await session.profile();
    } catch {
        profile = null;
    }
    if (!profile) redirect("/auth/login");

    let data: OrganizationWorkbenchData | null = null;
    let error: string | undefined;
    try {
        data = await createRequestApi().api.organization.workbench();
    } catch (cause) {
        error =
            cause instanceof ApiClientError && (cause.status === 0 || cause.status >= 500 || cause.code === "unavailable")
                ? "连接服务时遇到问题，请稍后刷新重试。"
                : "组织信息暂时无法读取，请稍后刷新重试。";
    }

    return (
        <main className="flex min-h-svh flex-col items-center justify-center bg-muted p-6 md:p-10">
            <div className="flex w-full max-w-sm flex-col gap-6 md:max-w-4xl">
                <header className="flex items-center justify-between gap-4">
                    <a
                        className="flex min-h-11 items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                        href="/"
                        aria-label="ZENTRIX 首页">
                        <img alt="" className="size-8 rounded-lg" height={32} src="/images/zentrix-logo.png" width={32} />
                        <span className="text-sm font-semibold tracking-tight">ZENTRIX</span>
                        <span className="text-sm text-muted-foreground">/</span>
                        <span className="text-sm text-muted-foreground">组织工作台</span>
                    </a>
                    <div className="flex items-center gap-2">
                        <ThemeToggle className="size-11" />
                        <form action={logoutAction}>
                            <Button className="min-h-11" type="submit" variant="outline">
                                退出
                            </Button>
                        </form>
                    </div>
                </header>

                <div className="flex flex-col gap-1">
                    <h1 className="text-2xl font-semibold tracking-tight">组织工作台</h1>
                    <p className="text-sm text-muted-foreground">
                        {profile.display_name}（{profile.username}）·
                        查看组织席位、订阅到期日，并作为组织管理员提交席位增购或开票申请。
                    </p>
                </div>

                {error || !data ? (
                    <ToastAlert role="alert" variant="destructive">
                        <AlertTitle>组织工作台暂时无法读取</AlertTitle>
                        <AlertDescription>{error ?? "请稍后刷新重试。"}</AlertDescription>
                    </ToastAlert>
                ) : (
                    <OrgWorkbench data={data} />
                )}
            </div>
        </main>
    );
}
