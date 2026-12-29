import { cache } from "react";
import Link from "@/components/student-link";
import { ArrowRight, BookOpenCheck, CalendarClock, CheckCircle2, CircleAlert, MessageSquareText, Sparkles } from "lucide-react";

import type { StudentOverview } from "@zentrix/package-api_client/types";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { buttonVariants } from "@zentrix/package-shadcn_ui/components/button";
import { Card, CardContent } from "@zentrix/package-shadcn_ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";
import { Progress } from "@zentrix/package-shadcn_ui/components/progress";
import { cn } from "@zentrix/package-shadcn_ui/lib/utils";

function formatDate(value: string, timezone: string) {
    try {
        return new Intl.DateTimeFormat("zh-CN", {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            timeZone: timezone,
        }).format(new Date(value));
    } catch {
        return new Intl.DateTimeFormat("zh-CN", { month: "short", day: "numeric" }).format(new Date(value));
    }
}

// Keep deadline filtering and labels consistent across renders of the same server request.
const getRequestTime = cache(Date.now);

function deadlineLabel(value: string, timezone: string, now: number) {
    const remaining = new Date(value).getTime() - now;
    if (remaining < 24 * 60 * 60 * 1000) return "即将截止";
    if (remaining < 3 * 24 * 60 * 60 * 1000) return "本周截止";
    return formatDate(value, timezone);
}

function feedbackDecision(decision: string) {
    if (decision === "passed") return { label: "已通过", variant: "secondary" as const };
    if (decision === "needs_revision") return { label: "需要修改", variant: "outline" as const };
    return { label: "教师反馈", variant: "secondary" as const };
}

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

export function StudentHome({
    overview,
    displayName,
    error,
}: {
    overview: StudentOverview | null;
    displayName: string;
    error?: string;
}) {
    const now = getRequestTime();
    const courses = overview?.courses ?? [];
    const activeCourses = courses.filter((course) => course.offeringStatus === "active");
    const pendingTasks = (overview?.upcomingTasks ?? []).filter((task) => !task.dueAt || new Date(task.dueAt).getTime() >= now);
    const completedLessons = courses.reduce((total, course) => total + course.completedLessons, 0);
    const requiredLessons = courses.reduce((total, course) => total + course.requiredLessons, 0);
    const featuredCourse = activeCourses.find((course) => course.progress < 100) ?? activeCourses[0];

    return (
        <div className="flex w-full flex-col gap-8 px-5 py-8 md:gap-10 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <section className="grid gap-5 xl:grid-cols-[minmax(16rem,0.85fr)_minmax(0,1.5fr)] xl:items-center xl:gap-8">
                <header className="flex flex-col gap-2">
                    <p className="flex items-center gap-2 text-sm font-medium text-primary">
                        <Sparkles aria-hidden="true" />
                        你的学习空间
                    </p>
                    <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">你好，{displayName}</h1>
                    <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                        一步一步完成课程与实践，新的进度正在累积。
                    </p>
                </header>

                {overview ? (
                    <section
                        aria-label="学习概况"
                        className="grid grid-cols-1 divide-y rounded-xl border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                        <div className="flex items-center gap-4 px-5 py-4 sm:px-4 sm:py-4">
                            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                                <BookOpenCheck aria-hidden="true" />
                            </span>
                            <div className="flex flex-col gap-0.5">
                                <p className="text-2xl font-semibold tabular-nums">{activeCourses.length}</p>
                                <p className="text-sm text-muted-foreground">进行中的课程</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-4 px-5 py-4 sm:px-4 sm:py-4">
                            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                                <CalendarClock aria-hidden="true" />
                            </span>
                            <div className="flex flex-col gap-0.5">
                                <p className="text-2xl font-semibold tabular-nums">{pendingTasks.length}</p>
                                <p className="text-sm text-muted-foreground">近期开放任务</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-4 px-5 py-4 sm:px-4 sm:py-4">
                            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                                <CheckCircle2 aria-hidden="true" />
                            </span>
                            <div className="flex flex-col gap-0.5">
                                <p className="text-2xl font-semibold tabular-nums">
                                    {completedLessons}
                                    <span className="text-base font-medium text-muted-foreground"> / {requiredLessons}</span>
                                </p>
                                <p className="text-sm text-muted-foreground">已完成必修课时</p>
                            </div>
                        </div>
                    </section>
                ) : null}
            </section>

            {error ? (
                <ToastAlert role="alert" variant="destructive">
                    <CircleAlert aria-hidden="true" />
                    <AlertTitle>学习数据暂时无法读取</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </ToastAlert>
            ) : null}

            {overview && courses.length === 0 ? (
                <Empty className="min-h-48 rounded-lg border border-dashed">
                    <EmptyHeader>
                        <EmptyTitle>课程正在等你</EmptyTitle>
                        <EmptyDescription>管理员完成班级与课程安排后，学习内容会显示在这里。</EmptyDescription>
                    </EmptyHeader>
                </Empty>
            ) : null}

            {overview && featuredCourse ? (
                <Card className="overflow-hidden border-primary/20 bg-primary/[0.035] py-0">
                    <CardContent className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_14rem] lg:items-center">
                        <div className="flex min-w-0 flex-col gap-5">
                            <div className="flex flex-col gap-2">
                                <Badge className="w-fit" variant="secondary">
                                    {featuredCourse.progress === 100 ? "已完成" : "继续学习"}
                                </Badge>
                                <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
                                    {featuredCourse.versionTitle}
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                    {featuredCourse.className} · 第 {featuredCourse.versionNumber} 版
                                </p>
                            </div>
                            <div className="flex flex-col gap-2">
                                <div className="flex items-baseline justify-between gap-3 text-sm">
                                    <span className="text-muted-foreground">必修课时进度</span>
                                    <span className="font-medium tabular-nums">
                                        {featuredCourse.completedLessons} / {featuredCourse.requiredLessons} 课时
                                    </span>
                                </div>
                                <Progress
                                    aria-label={`${featuredCourse.versionTitle}必修课时进度`}
                                    value={featuredCourse.progress}
                                />
                            </div>
                        </div>
                        <div className="flex flex-row items-center justify-between gap-4 border-t pt-5 lg:flex-col lg:items-end lg:border-t-0 lg:border-l lg:py-2 lg:ps-6">
                            <div className="flex items-baseline gap-1 text-primary">
                                <span className="text-5xl font-semibold tracking-tight tabular-nums">
                                    {featuredCourse.progress}
                                </span>
                                <span className="text-xl font-medium">%</span>
                            </div>
                            <Link
                                className={cn(buttonVariants({ className: "min-h-11" }))}
                                href={`/portal/courses/${featuredCourse.offeringId}`}>
                                查看课程
                                <ArrowRight aria-hidden="true" data-icon="inline-end" />
                            </Link>
                        </div>
                    </CardContent>
                </Card>
            ) : null}

            {overview ? (
                <div className="grid gap-8 xl:grid-cols-[minmax(0,1.2fr)_minmax(19rem,0.8fr)] xl:gap-10">
                    <section aria-labelledby="courses-title" className="min-w-0">
                        <div className="mb-4 flex items-end justify-between gap-4">
                            <div className="flex flex-col gap-1">
                                <h2 className="text-lg font-semibold" id="courses-title">
                                    我的课程
                                </h2>
                                <p className="text-sm text-muted-foreground">查看各课程的必修学习进度。</p>
                            </div>
                            {courses.length ? (
                                <Link className={cn(buttonVariants({ variant: "ghost", size: "sm" }))} href="/portal/courses">
                                    全部课程
                                    <ArrowRight aria-hidden="true" data-icon="inline-end" />
                                </Link>
                            ) : null}
                        </div>
                        {courses.length ? (
                            <ul className="flex flex-col divide-y divide-border border-y">
                                {courses.slice(0, 5).map((course) => (
                                    <li className="flex flex-col gap-3 py-4" key={course.offeringId}>
                                        <div className="flex min-w-0 items-start justify-between gap-4">
                                            <div className="flex min-w-0 flex-col gap-1">
                                                <p className="truncate font-medium">{course.versionTitle}</p>
                                                <p className="truncate text-sm text-muted-foreground">
                                                    {course.className} · 第 {course.versionNumber} 版
                                                </p>
                                            </div>
                                            {course.offeringStatus === "active" ? (
                                                <span className="shrink-0 text-sm font-medium tabular-nums">
                                                    {course.progress}%
                                                </span>
                                            ) : (
                                                <Badge className="shrink-0" variant="outline">
                                                    暂不可用
                                                </Badge>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <Progress
                                                aria-label={`${course.versionTitle}进度 ${course.progress}%`}
                                                className="flex-1"
                                                value={course.progress}
                                            />
                                            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                                {course.completedLessons}/{course.requiredLessons}
                                            </span>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <EmptySection
                                title="还没有课程安排"
                                description="课程加入学习空间后，你可以在这里查看每门课的进度。"
                            />
                        )}
                    </section>

                    <section aria-labelledby="tasks-title" className="min-w-0">
                        <div className="mb-4 flex flex-col gap-1">
                            <h2 className="text-lg font-semibold" id="tasks-title">
                                近期任务
                            </h2>
                            <p className="text-sm text-muted-foreground">留意开放任务和提交时间。</p>
                        </div>
                        {pendingTasks.length ? (
                            <ul className="flex flex-col divide-y divide-border border-y">
                                {pendingTasks.map((task) => (
                                    <li className="flex flex-col gap-2 py-4" key={task.taskId}>
                                        <Link
                                            className="flex flex-col gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                            href={`/portal/courses/${task.offeringId}/tasks/${encodeURIComponent(task.taskSlug)}`}>
                                            <div className="flex items-start justify-between gap-3">
                                                <p className="leading-6 font-medium">{task.title}</p>
                                                <Badge className="shrink-0" variant={task.required ? "secondary" : "outline"}>
                                                    {task.required ? "必修" : "选修"}
                                                </Badge>
                                            </div>
                                            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm text-muted-foreground">
                                                <span>{task.offeringName}</span>
                                                {task.dueAt ? (
                                                    <time dateTime={task.dueAt} title={`${task.timezone} 时间`}>
                                                        {deadlineLabel(task.dueAt, task.timezone, now)}
                                                    </time>
                                                ) : (
                                                    <span>按进度完成</span>
                                                )}
                                            </div>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <EmptySection
                                title="当前没有开放任务"
                                description="有新任务开放后，会在这里显示任务内容和截止时间。"
                            />
                        )}
                    </section>
                </div>
            ) : null}

            {overview ? (
                <section aria-labelledby="feedback-title" className="flex flex-col gap-4 border-t pt-7">
                    <div className="flex items-start gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-foreground">
                            <MessageSquareText aria-hidden="true" />
                        </span>
                        <div className="flex flex-col gap-1">
                            <h2 className="text-lg font-semibold" id="feedback-title">
                                教师反馈
                            </h2>
                            <p className="text-sm text-muted-foreground">回顾最近收到的建议，决定下一步怎么练习。</p>
                        </div>
                    </div>
                    {overview?.feedback.length ? (
                        <ul className="flex flex-col divide-y divide-border border-y">
                            {overview.feedback.slice(0, 3).map((item) => {
                                const decision = feedbackDecision(item.decision);
                                return (
                                    <li
                                        className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between"
                                        key={item.id}>
                                        <div className="flex min-w-0 flex-col gap-2">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <p className="font-medium">{item.taskTitle}</p>
                                                <Badge variant={decision.variant}>{decision.label}</Badge>
                                            </div>
                                            <p className="text-sm text-muted-foreground">{item.offeringName}</p>
                                            {item.feedback ? (
                                                <p className="max-w-3xl text-sm leading-6">{item.feedback}</p>
                                            ) : null}
                                            <Link
                                                className={cn(
                                                    buttonVariants({ variant: "link", className: "min-h-11 w-fit px-0" })
                                                )}
                                                href={`/portal/courses/${item.offeringId}/tasks/${encodeURIComponent(item.taskSlug)}`}>
                                                查看实训反馈
                                                <ArrowRight aria-hidden="true" data-icon="inline-end" />
                                            </Link>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-3 text-sm">
                                            <span className="text-muted-foreground">得分</span>
                                            <span className="font-semibold tabular-nums">{item.score}%</span>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    ) : (
                        <EmptySection title="还没有教师反馈" description="完成并提交实训后，教师的评语和成绩会显示在这里。" />
                    )}
                </section>
            ) : null}
        </div>
    );
}
