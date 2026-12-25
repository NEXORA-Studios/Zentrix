import Link from "next/link";
import { ArrowRight, BookOpenCheck, ClipboardList, Info } from "lucide-react";

import type { AdminCourseList } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-ui/components/badge";
import { buttonVariants } from "@zentrix/package-ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-ui/components/empty";
import { cn } from "@zentrix/package-ui/lib/utils";
import { formatDateTime, versionStatusLabel } from "@/lib/format";

export function ModeratorCourses({ data }: { data: AdminCourseList }) {
    const reviewQueue = data.reviewQueue;
    const versions = data.courses;
    const offerings = versions.reduce((total, version) => total + version.offeringCount, 0);

    return (
        <div className="flex w-full flex-col gap-8 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <header className="flex flex-col gap-2">
                <p className="flex items-center gap-2 text-sm font-medium text-primary">
                    <BookOpenCheck aria-hidden="true" />
                    内容审核
                </p>
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">课程审核</h1>
                <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                    审核教师提交的课程版本，管理课程下架与班级安排的紧急禁用。
                </p>
            </header>

            {versions.length ? (
                <section aria-label="课程统计" className="grid grid-cols-3 divide-x rounded-xl border bg-card sm:max-w-lg">
                    <div className="flex flex-col gap-0.5 px-4 py-3 sm:px-5">
                        <span className="text-xl font-semibold tabular-nums">{reviewQueue.length}</span>
                        <span className="text-xs text-muted-foreground">待审核版本</span>
                    </div>
                    <div className="flex flex-col gap-0.5 px-4 py-3 sm:px-5">
                        <span className="text-xl font-semibold tabular-nums">{versions.length}</span>
                        <span className="text-xs text-muted-foreground">课程版本</span>
                    </div>
                    <div className="flex flex-col gap-0.5 px-4 py-3 sm:px-5">
                        <span className="text-xl font-semibold tabular-nums">{offerings}</span>
                        <span className="text-xs text-muted-foreground">班级安排</span>
                    </div>
                </section>
            ) : null}

            <section aria-labelledby="review-queue-title" className="min-w-0">
                <div className="mb-4 flex flex-col gap-1">
                    <h2 className="text-lg font-semibold" id="review-queue-title">
                        待审核
                    </h2>
                    <p className="text-sm text-muted-foreground">教师提交后等待审核的版本，优先处理以免阻塞开课。</p>
                </div>
                {reviewQueue.length ? (
                    <ul className="flex flex-col divide-y divide-border border-y">
                        {reviewQueue.map((item) => (
                            <li
                                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                                key={item.versionId}>
                                <div className="flex min-w-0 flex-col gap-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h3 className="font-medium">{item.courseTitle}</h3>
                                        <Badge variant="secondary">v{item.versionNumber}</Badge>
                                        <Badge variant="secondary">审核中</Badge>
                                    </div>
                                    <p className="text-sm text-muted-foreground">负责人：{item.ownerName}</p>
                                    <p className="text-xs text-muted-foreground">
                                        提交于 {formatDateTime(item.createdAt) ?? "—"}
                                    </p>
                                </div>
                                <Link
                                    aria-label={`检查课程：${item.courseTitle}`}
                                    className={cn(buttonVariants({ variant: "outline", className: "min-h-11 shrink-0" }))}
                                    href={`/portal/courses/${item.versionId}`}>
                                    检查课程
                                    <ArrowRight aria-hidden="true" data-icon="inline-end" />
                                </Link>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <Empty className="min-h-40 rounded-xl border border-dashed">
                        <EmptyHeader>
                            <EmptyTitle>没有待审核课程</EmptyTitle>
                            <EmptyDescription>教师提交新版本后，会出现在这里。</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                )}
            </section>

            <section aria-labelledby="all-versions-title" className="min-w-0 border-t pt-8">
                <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                    <div className="flex flex-col gap-1">
                        <h2 className="text-lg font-semibold" id="all-versions-title">
                            全部版本
                        </h2>
                        <p className="text-sm text-muted-foreground">最近 200 个课程版本，按创建时间倒序。</p>
                    </div>
                    <p className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Info aria-hidden="true" />
                        查看草稿和提交内容会记录管理员审计事件。
                    </p>
                </div>

                {versions.length ? (
                    <ul className="flex flex-col divide-y divide-border border-y">
                        {versions.map((version) => {
                            const status = versionStatusLabel(version.versionStatus);
                            return (
                                <li
                                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                                    key={`${version.versionId}-${version.versionNumber}`}>
                                    <div className="flex min-w-0 flex-col gap-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h3 className="font-medium">{version.title}</h3>
                                            <Badge variant="secondary">v{version.versionNumber}</Badge>
                                            <Badge variant={status.tone}>{status.label}</Badge>
                                        </div>
                                        <p className="truncate text-sm text-muted-foreground">
                                            {version.versionTitle} · 负责人 {version.ownerName}
                                        </p>
                                        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                            <span className="font-mono">{version.slug}</span>
                                            <span>班级安排 {version.offeringCount}</span>
                                            <span>创建于 {formatDateTime(version.createdAt) ?? "—"}</span>
                                        </p>
                                    </div>
                                    <Link
                                        aria-label={`检查课程版本：${version.title}`}
                                        className={cn(buttonVariants({ variant: "ghost", className: "min-h-11 shrink-0" }))}
                                        href={`/portal/courses/${version.versionId}`}>
                                        <ClipboardList aria-hidden="true" data-icon="inline-start" />
                                        检查
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <Empty className="min-h-40 rounded-xl border border-dashed">
                        <EmptyHeader>
                            <EmptyTitle>没有课程数据</EmptyTitle>
                            <EmptyDescription>教师创建课程后，版本会显示在这里。</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                )}
            </section>
        </div>
    );
}
