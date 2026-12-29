import Link from "next/link";
import { BookOpen, BookOpenText, Building2, Check, Server, UserRound } from "lucide-react";

import type { AccountWorkspace, AppKey } from "@zentrix/package-api_client/types";
import { Alert, AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { buttonVariants } from "@zentrix/package-shadcn_ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/package-shadcn_ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";
import { Separator } from "@zentrix/package-shadcn_ui/components/separator";

import { ButtonLink } from "@/components/button-link";
import { EntitlementDetails } from "@/components/entitlement-card";
import { PORTAL_LABELS } from "@/lib/portals";
import { profileUrl, workspacePortalUrl, type WorkspaceQuery } from "@/lib/workspaces";

export const ROLE_LABELS = { student: "学员", teacher: "教师", admin: "组织管理员", console: "平台运维" };
const PORTAL_ICONS = { student: BookOpen, teacher: BookOpenText, admin: Building2, console: Server };
const WORKSPACE_ICONS = { personal: UserRound, organization: Building2, platform: Server };

type WorkspaceCardProps = {
    workspaces: AccountWorkspace[] | undefined;
    selected: AccountWorkspace | undefined;
    portal: AppKey | undefined;
    requested: WorkspaceQuery;
};

function WorkspaceDetails({ workspace, retryHref }: { workspace: AccountWorkspace; retryHref: string }) {
    return (
        <section aria-labelledby="workspace-name" className="flex min-w-0 flex-col gap-4 p-5 text-sm wrap-anywhere">
            <h3 className="text-base font-semibold" id="workspace-name">
                {workspace.name}
            </h3>
            <p className="flex flex-wrap gap-2">
                <span className="w-20 text-muted-foreground">我的角色</span>
                {workspace.portals.map((portal) => ROLE_LABELS[portal]).join("、") || "暂无可用角色"}
            </p>
            <EntitlementDetails workspace={workspace} retryHref={retryHref} />
            <Separator />
            {workspace.portals.length ? (
                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                    {workspace.portals.map((portal) => {
                        const Icon = PORTAL_ICONS[portal];
                        return (
                            <ButtonLink
                                key={portal}
                                className="min-h-11"
                                href={workspacePortalUrl(portal, workspace)}
                                variant="outline">
                                <Icon aria-hidden="true" data-icon="inline-start" />
                                进入{PORTAL_LABELS[portal]}
                            </ButtonLink>
                        );
                    })}
                </div>
            ) : (
                <p className="text-muted-foreground">此工作空间暂无应用入口，请联系管理员确认权限。</p>
            )}
        </section>
    );
}

export function WorkspaceCard({ workspaces, selected, portal, requested }: WorkspaceCardProps) {
    return (
        <Card className="scroll-mt-20 gap-0 py-0" id="workspaces" tabIndex={-1}>
            <CardHeader className="border-b py-5">
                <CardTitle>
                    <h2>工作空间</h2>
                </CardTitle>
                <CardDescription>选择工作空间，查看授权和角色，进入对应应用。</CardDescription>
            </CardHeader>
            <CardContent className="px-0">
                {!workspaces ? (
                    <Alert>
                        <AlertTitle>无法加载工作空间</AlertTitle>
                        <AlertDescription>
                            <a
                                className={buttonVariants({ variant: "outline", className: "min-h-11" })}
                                href={profileUrl(portal, requested)}>
                                重试
                            </a>
                        </AlertDescription>
                    </Alert>
                ) : !workspaces.length ? (
                    <Empty>
                        <EmptyHeader>
                            <EmptyTitle>{requested === undefined ? "暂无工作空间" : "所选工作空间已不可用"}</EmptyTitle>
                            <EmptyDescription>请联系管理员确认账号权限。</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                ) : (
                    <div className="grid md:grid-cols-[minmax(12rem,30%)_minmax(0,1fr)]">
                        <nav
                            aria-label="选择工作空间"
                            className="flex max-h-48 min-w-0 flex-col gap-2 overflow-y-auto border-b p-3 md:max-h-none md:overflow-visible md:border-e md:border-b-0">
                            {workspaces.map(({ id, name, kind }) => {
                                const Icon = WORKSPACE_ICONS[kind];
                                return (
                                    <Link
                                        key={id}
                                        href={profileUrl(portal, id)}
                                        prefetch={false}
                                        aria-current={selected?.id === id ? "page" : undefined}
                                        className="flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:bg-accent aria-[current=page]:font-medium aria-[current=page]:text-accent-foreground">
                                        <Icon aria-hidden="true" className="size-4 shrink-0" />
                                        <span className="min-w-0 wrap-anywhere">{name}</span>
                                        {selected?.id === id ? (
                                            <Check aria-hidden="true" className="ms-auto size-4 shrink-0" />
                                        ) : null}
                                    </Link>
                                );
                            })}
                        </nav>
                        {selected ? (
                            <WorkspaceDetails workspace={selected} retryHref={profileUrl(portal, selected.id)} />
                        ) : (
                            <Empty role="status">
                                <EmptyHeader>
                                    <EmptyTitle>所选工作空间已不可用</EmptyTitle>
                                    <EmptyDescription>请重新选择工作空间。</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
