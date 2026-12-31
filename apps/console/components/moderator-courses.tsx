"use client";

import Link from "next/link";
import { ArrowRight, BookOpenCheck, Info } from "lucide-react";

import type { AdminCourseList } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { buttonVariants } from "@zentrix/package-shadcn_ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@zentrix/package-shadcn_ui/components/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@zentrix/package-shadcn_ui/components/tabs";
import { ConsolePagination } from "@/components/console-pagination";
import { formatDateTime, versionStatusLabel } from "@/lib/format";

export function ModeratorCourses({ data }: { data: AdminCourseList }) {
    const reviewQueue = data.reviewQueue;
    const versions = data.courses;
    const reviewTotal = data.reviewPagination?.total ?? reviewQueue.length;
    const versionsTotal = data.pagination?.total ?? versions.length;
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
                        <span className="text-xl font-semibold tabular-nums">{reviewTotal}</span>
                        <span className="text-xs text-muted-foreground">待审核版本</span>
                    </div>
                    <div className="flex flex-col gap-0.5 px-4 py-3 sm:px-5">
                        <span className="text-xl font-semibold tabular-nums">{versionsTotal}</span>
                        <span className="text-xs text-muted-foreground">课程版本</span>
                    </div>
                    <div className="flex flex-col gap-0.5 px-4 py-3 sm:px-5">
                        <span className="text-xl font-semibold tabular-nums">{offerings}</span>
                        <span className="text-xs text-muted-foreground">班级安排</span>
                    </div>
                </section>
            ) : null}

            <Tabs className="min-w-0 gap-6" defaultValue="review">
                <TabsList aria-label="课程审核分区" className="min-h-11 w-full max-w-full flex-wrap" variant="line">
                    <TabsTrigger className="min-h-11 px-4" value="review">
                        待审核{reviewTotal ? `（${reviewTotal}）` : ""}
                    </TabsTrigger>
                    <TabsTrigger className="min-h-11 px-4" value="versions">
                        全部版本（{versionsTotal}）
                    </TabsTrigger>
                </TabsList>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="review">
                    <div className="flex min-w-0 flex-col gap-4">
                        <p className="text-sm text-muted-foreground">教师提交后等待审核的版本，优先处理以免阻塞开课。</p>
                        {reviewQueue.length ? (
                            <div className="overflow-hidden rounded-xl border">
                                <Table className="min-w-[52rem]">
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>课程</TableHead>
                                            <TableHead>版本</TableHead>
                                            <TableHead>负责人</TableHead>
                                            <TableHead>提交时间</TableHead>
                                            <TableHead className="text-end">操作</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {reviewQueue.map((item) => (
                                            <TableRow key={item.versionId}>
                                                <TableCell className="font-medium whitespace-normal">
                                                    {item.courseTitle}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="secondary">v{item.versionNumber}</Badge>
                                                </TableCell>
                                                <TableCell className="text-muted-foreground">{item.ownerName}</TableCell>
                                                <TableCell className="text-muted-foreground">
                                                    {formatDateTime(item.createdAt) ?? "—"}
                                                </TableCell>
                                                <TableCell className="text-end">
                                                    <Link
                                                        aria-label={`检查课程：${item.courseTitle}`}
                                                        className={buttonVariants({ variant: "outline", size: "lg" })}
                                                        href={`/workspace/console/courses/${item.versionId}`}>
                                                        检查课程
                                                        <ArrowRight aria-hidden="true" data-icon="inline-end" />
                                                    </Link>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        ) : (
                            <Empty className="min-h-40 rounded-xl border border-dashed">
                                <EmptyHeader>
                                    <EmptyTitle>没有待审核课程</EmptyTitle>
                                    <EmptyDescription>教师提交新版本后，会出现在这里。</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}
                        <ConsolePagination
                            label="待审核课程分页"
                            page={data.reviewPagination?.page ?? 1}
                            pageParam="reviewPage"
                            pageSize={data.reviewPagination?.pageSize ?? 25}
                            path="/workspace/console/courses"
                            total={reviewTotal}
                        />
                    </div>
                </TabsContent>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="versions">
                    <div className="flex min-w-0 flex-col gap-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                            <p className="text-sm text-muted-foreground">按创建时间倒序。</p>
                            <p className="flex items-center gap-2 text-xs text-muted-foreground">
                                <Info aria-hidden="true" />
                                查看草稿和提交内容会记录管理员审计事件。
                            </p>
                        </div>
                        {versions.length ? (
                            <div className="overflow-hidden rounded-xl border">
                                <Table className="min-w-[60rem]">
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>课程</TableHead>
                                            <TableHead>版本</TableHead>
                                            <TableHead>状态</TableHead>
                                            <TableHead>负责人</TableHead>
                                            <TableHead>班级安排</TableHead>
                                            <TableHead>创建时间</TableHead>
                                            <TableHead className="text-end">操作</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {versions.map((version) => {
                                            const status = versionStatusLabel(version.versionStatus);
                                            return (
                                                <TableRow key={`${version.versionId}-${version.versionNumber}`}>
                                                    <TableCell className="whitespace-normal">
                                                        <span className="flex flex-col gap-0.5">
                                                            <span className="font-medium">{version.title}</span>
                                                            <span className="font-mono text-xs text-muted-foreground">
                                                                {version.slug}
                                                            </span>
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="whitespace-normal">
                                                        <span className="flex flex-col gap-0.5">
                                                            <Badge variant="secondary">v{version.versionNumber}</Badge>
                                                            <span className="text-xs text-muted-foreground">
                                                                {version.versionTitle}
                                                            </span>
                                                        </span>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant={status.tone}>{status.label}</Badge>
                                                    </TableCell>
                                                    <TableCell className="text-muted-foreground">{version.ownerName}</TableCell>
                                                    <TableCell className="text-muted-foreground tabular-nums">
                                                        {version.offeringCount}
                                                    </TableCell>
                                                    <TableCell className="text-muted-foreground">
                                                        {formatDateTime(version.createdAt) ?? "—"}
                                                    </TableCell>
                                                    <TableCell className="text-end">
                                                        <Link
                                                            aria-label={`检查课程版本：${version.title}`}
                                                            className={buttonVariants({ variant: "outline", size: "lg" })}
                                                            href={`/workspace/console/courses/${version.versionId}`}>
                                                            检查
                                                        </Link>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </div>
                        ) : (
                            <Empty className="min-h-40 rounded-xl border border-dashed">
                                <EmptyHeader>
                                    <EmptyTitle>没有课程数据</EmptyTitle>
                                    <EmptyDescription>教师创建课程后，版本会显示在这里。</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}
                        <ConsolePagination
                            label="课程版本分页"
                            page={data.pagination?.page ?? 1}
                            pageSize={data.pagination?.pageSize ?? 25}
                            path="/workspace/console/courses"
                            total={versionsTotal}
                        />
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    );
}
