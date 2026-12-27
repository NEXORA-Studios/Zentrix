"use client";

import Link from "next/link";
import { ArrowLeft, ClipboardList, History, Info, NotebookPen, Server } from "lucide-react";

import type { AdminVersionDetail } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { buttonVariants } from "@zentrix/package-shadcn_ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";
import { Separator } from "@zentrix/package-shadcn_ui/components/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@zentrix/package-shadcn_ui/components/tabs";
import { cn } from "@zentrix/package-shadcn_ui/lib/utils";
import { CourseStatusForm, ReviewCourseForm } from "@/components/course-actions";
import { ModeratorItemDialog } from "@/components/moderator-item-dialog";
import { LessonReviewList, OfferingStatusList, TaskReviewList } from "@/components/moderator-course-content";
import { auditResultLabel, formatDateTime, versionStatusLabel } from "@/lib/format";

export function ModeratorVersion({ detail }: { detail: AdminVersionDetail }) {
    const status = versionStatusLabel(detail.version.status);
    const lessons = [...detail.lessons].sort((left, right) => left.position - right.position);
    const tasks = [...detail.tasks].sort((left, right) => left.position - right.position);

    return (
        <div className="flex w-full flex-col gap-8 px-5 py-8 md:gap-10 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <Link className={cn(buttonVariants({ variant: "ghost", className: "min-h-11 w-fit px-2" }))} href="/portal/courses">
                <ArrowLeft aria-hidden="true" data-icon="inline-start" />
                返回课程审核
            </Link>

            <header className="flex flex-col gap-3 border-b pb-7">
                <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    <span>{detail.course.title}</span>
                    <span aria-hidden="true">·</span>
                    <span>负责人 {detail.version.ownerName}</span>
                </p>
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{detail.version.title}</h1>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Badge variant="secondary">v{detail.version.versionNumber}</Badge>
                        <Badge variant={status.tone}>{status.label}</Badge>
                    </div>
                </div>
                {detail.version.description ? (
                    <p className="max-w-3xl text-sm leading-7 whitespace-pre-wrap text-muted-foreground">
                        {detail.version.description}
                    </p>
                ) : null}
                <p className="text-xs text-muted-foreground">
                    创建于 {formatDateTime(detail.version.createdAt) ?? "—"}
                    {detail.version.publishedAt ? ` · 发布于 ${formatDateTime(detail.version.publishedAt)}` : ""}
                </p>
            </header>

            <Tabs className="min-w-0 gap-6" defaultValue={detail.version.status === "in_review" ? "review" : "content"}>
                <TabsList aria-label="课程版本审核分区" className="min-h-11 w-full max-w-full flex-wrap" variant="line">
                    <TabsTrigger className="min-h-11 px-4" value="review">
                        审核与历史
                    </TabsTrigger>
                    <TabsTrigger className="min-h-11 px-4" value="content">
                        课程内容（{lessons.length + tasks.length}）
                    </TabsTrigger>
                    <TabsTrigger className="min-h-11 px-4" value="offerings">
                        班级安排（{detail.offerings.length}）
                    </TabsTrigger>
                </TabsList>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="review">
                    <div className="grid gap-8 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] xl:gap-10">
                        <section aria-labelledby="review-title" className="flex flex-col gap-4">
                            <div className="flex flex-col gap-1">
                                <h2 className="text-lg font-semibold" id="review-title">
                                    待审核
                                </h2>
                                <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                                    <Info aria-hidden="true" className="size-4" />
                                    查看草稿和提交会记录管理员审计事件。
                                </p>
                            </div>
                            {detail.version.status === "in_review" ? (
                                <ModeratorItemDialog
                                    title={`审核课程版本：${detail.version.title}`}
                                    description="选择审核通过或退回修改，并填写审计原因。"
                                    trigger="打开审核表单"
                                    className={cn(buttonVariants({ className: "min-h-11 w-fit justify-center" }))}>
                                    <ReviewCourseForm versionId={detail.version.id} />
                                </ModeratorItemDialog>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    此版本当前状态为「{status.label}」，没有待处理的审核动作。
                                </p>
                            )}
                        </section>

                        <section aria-labelledby="events-title" className="flex flex-col gap-3">
                            <div className="flex items-center gap-2">
                                <History aria-hidden="true" className="size-4 text-muted-foreground" />
                                <h2 className="text-lg font-semibold" id="events-title">
                                    审核历史
                                </h2>
                            </div>
                            {detail.events.length ? (
                                <ol className="flex flex-col divide-y divide-border border-y">
                                    {detail.events.map((event) => {
                                        const result = auditResultLabel(event.result);
                                        return (
                                            <li className="flex flex-col gap-1 py-3" key={event.id}>
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <span className="font-mono text-xs">{event.action}</span>
                                                    <Badge variant={result.tone}>{result.label}</Badge>
                                                </div>
                                                <p className="text-sm text-muted-foreground">
                                                    {event.actorName ?? "系统"} · {formatDateTime(event.createdAt) ?? "—"}
                                                </p>
                                                {event.reason ? <p className="text-sm leading-6">{event.reason}</p> : null}
                                            </li>
                                        );
                                    })}
                                </ol>
                            ) : (
                                <Empty className="min-h-32 rounded-lg border border-dashed">
                                    <EmptyHeader>
                                        <EmptyTitle>还没有审核记录</EmptyTitle>
                                        <EmptyDescription>提交或审核动作会记录在这里。</EmptyDescription>
                                    </EmptyHeader>
                                </Empty>
                            )}
                        </section>
                    </div>
                </TabsContent>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="content">
                    <div className="grid gap-10 xl:grid-cols-[minmax(0,1.15fr)_minmax(21rem,0.85fr)] xl:gap-12">
                        <section aria-labelledby="lessons-title" className="min-w-0">
                            <div className="mb-4 flex items-end justify-between gap-3">
                                <div className="flex items-start gap-3">
                                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-foreground">
                                        <ClipboardList aria-hidden="true" />
                                    </span>
                                    <div className="flex flex-col gap-1">
                                        <h2 className="text-xl font-semibold" id="lessons-title">
                                            章节内容
                                        </h2>
                                        <p className="text-sm text-muted-foreground">打开章节独立页面审阅正文与检测答案。</p>
                                    </div>
                                </div>
                                <Badge variant="secondary">{lessons.length} 个</Badge>
                            </div>
                            <LessonReviewList lessons={lessons} versionId={detail.version.id} />
                        </section>

                        <section aria-labelledby="tasks-title" className="min-w-0">
                            <div className="mb-4 flex items-end justify-between gap-3">
                                <div className="flex items-start gap-3">
                                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-foreground">
                                        <NotebookPen aria-hidden="true" />
                                    </span>
                                    <div className="flex flex-col gap-1">
                                        <h2 className="text-xl font-semibold" id="tasks-title">
                                            实训任务
                                        </h2>
                                        <p className="text-sm text-muted-foreground">
                                            打开实训独立页面检查 Notebook、自动测试与评分量规。
                                        </p>
                                    </div>
                                </div>
                                <Badge variant="secondary">{tasks.length} 个</Badge>
                            </div>
                            <TaskReviewList tasks={tasks} versionId={detail.version.id} />
                        </section>
                    </div>
                </TabsContent>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="offerings">
                    <div className="grid gap-8 xl:grid-cols-[minmax(0,1.15fr)_minmax(21rem,0.85fr)] xl:gap-12">
                        <section aria-labelledby="offerings-title" className="flex flex-col gap-3">
                            <div className="flex items-center gap-2">
                                <Server aria-hidden="true" className="size-4 text-muted-foreground" />
                                <h2 className="text-lg font-semibold" id="offerings-title">
                                    班级安排
                                </h2>
                            </div>
                            <p className="text-sm text-muted-foreground">
                                班级已使用该版本；新版本不会改变现有安排。点击安排可查看状态操作。
                            </p>
                            <OfferingStatusList offerings={detail.offerings} />
                        </section>

                        <div className="flex flex-col gap-8">
                            <Separator />
                            <section aria-labelledby="course-status-title" className="flex flex-col gap-3">
                                <div className="flex flex-col gap-1">
                                    <h2 className="text-lg font-semibold" id="course-status-title">
                                        课程级状态
                                    </h2>
                                    <p className="text-sm text-muted-foreground">
                                        下架会停止所有班级对新内容的访问，操作不可自动回滚。
                                    </p>
                                </div>
                                <ModeratorItemDialog
                                    title="课程级状态操作"
                                    description="下架会停止所有班级对新内容的访问，操作不可自动回滚。请填写操作原因。"
                                    trigger={detail.course.status === "withdrawn" ? "恢复课程" : "课程下架"}
                                    className={cn(
                                        buttonVariants({
                                            variant: detail.course.status === "withdrawn" ? "outline" : "destructive",
                                            className: "min-h-11 w-fit justify-center",
                                        })
                                    )}>
                                    <CourseStatusForm courseId={detail.course.id} status={detail.course.status} />
                                </ModeratorItemDialog>
                            </section>
                        </div>
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    );
}
