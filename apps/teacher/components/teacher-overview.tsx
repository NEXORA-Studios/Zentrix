import Link from "@/components/teacher-link";
import { ArrowRight, CircleAlert, ClipboardCheck, GraduationCap, LayoutDashboard, ServerCrash, UsersRound } from "lucide-react";

import type { TeacherOverview } from "@zentrix/package-api_client/types";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { buttonVariants } from "@zentrix/package-shadcn_ui/components/button";
import { Card, CardContent } from "@zentrix/package-shadcn_ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";
import { cn } from "@zentrix/package-shadcn_ui/lib/utils";
import { classStatusLabel, formatDateTime, testStatusLabel } from "@/lib/format";

function EmptySection({ title, description }: { title: string; description: string }) {
    return (
        <Empty className="min-h-48 rounded-lg border border-dashed">
            <EmptyHeader>
                <EmptyTitle>{title}</EmptyTitle>
                <EmptyDescription>{description}</EmptyDescription>
            </EmptyHeader>
        </Empty>
    );
}

function Metric({ icon, value, label, note }: { icon: React.ReactNode; value: React.ReactNode; label: string; note: string }) {
    return (
        <div className="flex items-center gap-4 px-5 py-4 sm:px-6">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">{icon}</span>
            <div className="flex min-w-0 flex-col gap-0.5">
                <p className="text-2xl font-semibold tabular-nums">{value}</p>
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="text-xs text-muted-foreground">{note}</p>
            </div>
        </div>
    );
}

export function TeacherOverview({
    overview,
    displayName,
    error,
}: {
    overview: TeacherOverview | null;
    displayName: string;
    error?: string;
}) {
    const metrics = overview?.metrics;
    const pending = overview?.pending ?? [];
    const failures = overview?.platformFailures ?? [];
    const classes = overview?.classes ?? [];
    const focus = pending[0];

    return (
        <div className="flex w-full flex-col gap-8 px-5 py-8 md:gap-10 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <header className="flex flex-col gap-2">
                <p className="flex items-center gap-2 text-sm font-medium text-primary">
                    <LayoutDashboard aria-hidden="true" />
                    教学工作台
                </p>
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">你好，{displayName}</h1>
                <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                    掌握班级进度、安排课程内容，并及时处理待批改的实训提交。
                </p>
            </header>

            {error ? (
                <ToastAlert role="alert" variant="destructive">
                    <CircleAlert aria-hidden="true" />
                    <AlertTitle>教学数据暂时无法读取</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </ToastAlert>
            ) : null}

            {overview && classes.length === 0 ? (
                <EmptySection title="还没有授课班级" description="管理员完成班级与教师分配后，班级与学员进度会显示在这里。" />
            ) : null}

            {metrics ? (
                <section
                    aria-label="教学概况"
                    className="grid grid-cols-1 divide-y rounded-xl border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                    <Metric
                        icon={<GraduationCap aria-hidden="true" />}
                        label="授课班级"
                        note="当前由你负责的班级"
                        value={metrics.assignedClasses}
                    />
                    <Metric
                        icon={<UsersRound aria-hidden="true" />}
                        label="班级学员"
                        note="授课班级在册学员总数"
                        value={metrics.students}
                    />
                    <Metric
                        icon={<ClipboardCheck aria-hidden="true" />}
                        label="待批改提交"
                        note="自动测试完成，等待教师评分"
                        value={metrics.toReview}
                    />
                </section>
            ) : null}

            {focus ? (
                <Card className="overflow-hidden border-primary/20 bg-primary/[0.035] py-0">
                    <CardContent className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_14rem] lg:items-center">
                        <div className="flex min-w-0 flex-col gap-4">
                            <div className="flex flex-col gap-2">
                                <Badge className="w-fit" variant="secondary">
                                    优先批改
                                </Badge>
                                <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{focus.taskTitle}</h2>
                                <p className="text-sm text-muted-foreground">
                                    {focus.studentName} · {focus.offeringName}
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
                                <Badge variant={testStatusLabel(focus.testStatus).tone}>
                                    {testStatusLabel(focus.testStatus).label}
                                </Badge>
                                <span>提交于 {formatDateTime(focus.createdAt, focus.timezone) ?? "—"}</span>
                            </div>
                        </div>
                        <div className="flex items-center justify-between gap-4 border-t pt-5 lg:flex-col lg:items-end lg:border-t-0 lg:border-l lg:py-2 lg:ps-6">
                            <p className="text-sm text-muted-foreground">
                                共 <span className="font-semibold text-foreground tabular-nums">{pending.length}</span> 份待处理
                            </p>
                            <Link
                                className={cn(buttonVariants({ className: "min-h-11" }))}
                                href={`/portal/grading/${focus.submissionId}`}>
                                开始批改
                                <ArrowRight aria-hidden="true" data-icon="inline-end" />
                            </Link>
                        </div>
                    </CardContent>
                </Card>
            ) : null}

            {overview ? (
                <div className="grid gap-8 xl:grid-cols-[minmax(0,1.2fr)_minmax(19rem,0.8fr)] xl:gap-10">
                    <section aria-labelledby="pending-title" className="min-w-0">
                        <div className="mb-4 flex items-end justify-between gap-4">
                            <div className="flex flex-col gap-1">
                                <h2 className="text-lg font-semibold" id="pending-title">
                                    待处理提交
                                </h2>
                                <p className="text-sm text-muted-foreground">自动测试已完成，等待你的评分与反馈。</p>
                            </div>
                            {pending.length ? (
                                <Link className={cn(buttonVariants({ variant: "ghost", size: "sm" }))} href="/portal/grading">
                                    查看全部
                                    <ArrowRight aria-hidden="true" data-icon="inline-end" />
                                </Link>
                            ) : null}
                        </div>
                        {pending.length ? (
                            <ul className="flex flex-col divide-y divide-border border-y">
                                {pending.map((item) => {
                                    const test = testStatusLabel(item.testStatus);
                                    return (
                                        <li className="flex flex-col gap-3 py-4" key={item.submissionId}>
                                            <div className="flex min-w-0 items-start justify-between gap-4">
                                                <div className="flex min-w-0 flex-col gap-1">
                                                    <p className="truncate font-medium">{item.taskTitle}</p>
                                                    <p className="truncate text-sm text-muted-foreground">
                                                        {item.studentName} · {item.offeringName}
                                                    </p>
                                                </div>
                                                <Badge className="shrink-0" variant={test.tone}>
                                                    {test.label}
                                                </Badge>
                                            </div>
                                            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                                                <time className="text-muted-foreground" dateTime={item.createdAt}>
                                                    提交于 {formatDateTime(item.createdAt, item.timezone) ?? "—"}
                                                </time>
                                                <Link
                                                    className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                                                    href={`/portal/grading/${item.submissionId}`}>
                                                    批改
                                                    <ArrowRight aria-hidden="true" data-icon="inline-end" />
                                                </Link>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : (
                            <EmptySection
                                title="没有待处理的提交"
                                description="学员提交完成自动测试后，会出现在这里等待评分。"
                            />
                        )}

                        {failures.length ? (
                            <div className="mt-8 flex flex-col gap-3">
                                <div className="flex items-center gap-2">
                                    <ServerCrash aria-hidden="true" className="text-destructive" />
                                    <h3 className="text-sm font-semibold">平台故障（不计入成绩）</h3>
                                </div>
                                <ul className="flex flex-col divide-y divide-border border-y">
                                    {failures.map((item) => (
                                        <li
                                            className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                                            key={item.submissionId}>
                                            <span className="min-w-0">
                                                <span className="font-medium">{item.taskTitle}</span>
                                                <span className="text-muted-foreground"> · {item.studentName}</span>
                                            </span>
                                            <Link
                                                className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
                                                href={`/portal/grading/${item.submissionId}`}>
                                                打开提交
                                                <ArrowRight aria-hidden="true" data-icon="inline-end" />
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ) : null}
                    </section>

                    <section aria-labelledby="class-progress-title" className="min-w-0">
                        <div className="mb-4 flex flex-col gap-1">
                            <h2 className="text-lg font-semibold" id="class-progress-title">
                                班级进度
                            </h2>
                            <p className="text-sm text-muted-foreground">查看各班学员的必修完成情况。</p>
                        </div>
                        {classes.length ? (
                            <ul className="flex flex-col divide-y divide-border border-y">
                                {classes.map((item) => {
                                    const status = classStatusLabel(item.status);
                                    return (
                                        <li className="flex items-center justify-between gap-3 py-3" key={item.id}>
                                            <div className="flex min-w-0 flex-col gap-1">
                                                <p className="truncate font-medium">{item.name}</p>
                                                <Badge className="w-fit" variant={status.tone}>
                                                    {status.label}
                                                </Badge>
                                            </div>
                                            <Link
                                                aria-label={`查看班级：${item.name}`}
                                                className={cn(
                                                    buttonVariants({ variant: "ghost", size: "icon-sm", className: "size-11" })
                                                )}
                                                href="/portal/classes">
                                                <ArrowRight aria-hidden="true" />
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : (
                            <EmptySection title="当前没有负责的班级" description="班级分配完成后会显示在这里。" />
                        )}
                    </section>
                </div>
            ) : null}
        </div>
    );
}
