import Link from "@/components/student-link";
import { ArrowLeft, ArrowRight, BookOpenCheck, CalendarClock, CircleCheck, LockKeyhole, NotebookPen } from "lucide-react";

import type { StudentCourseDetail } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { buttonVariants } from "@zentrix/package-shadcn_ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";
import { Progress } from "@zentrix/package-shadcn_ui/components/progress";
import { cn } from "@zentrix/package-shadcn_ui/lib/utils";

function formatDate(value: string | null, timezone: string) {
    if (!value) return null;
    try {
        return new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "short", timeZone: timezone }).format(
            new Date(value)
        );
    } catch {
        return new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
    }
}

function accessLabel(isOpen: boolean, opensAt: string | null, prerequisitesRemaining: number | null, timezone: string) {
    if (isOpen) return null;
    if (prerequisitesRemaining && prerequisitesRemaining > 0) return `${prerequisitesRemaining} 个前置课时尚未完成`;
    const openDate = formatDate(opensAt, timezone);
    return openDate ? `开放时间：${openDate}` : "尚未开放";
}

export function StudentCourseDetailPage({ course }: { course: StudentCourseDetail }) {
    const readOnly = course.readOnly !== false;
    const lessons = [...course.lessons].sort((a, b) => a.position - b.position);
    const tasks = course.tasks;

    return (
        <div className="mx-auto flex w-full flex-col gap-8 px-5 py-8 md:gap-10 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <Link className={cn(buttonVariants({ variant: "ghost", className: "min-h-11 w-fit px-2" }))} href="/portal/courses">
                <ArrowLeft aria-hidden="true" data-icon="inline-start" />
                返回我的课程
            </Link>

            <header className="grid gap-6 border-b pb-7 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-end">
                <div className="flex flex-col gap-3">
                    <p className="text-sm text-muted-foreground">
                        {course.className} · 第 {course.versionNumber} 版
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{course.versionTitle}</h1>
                        {readOnly ? <Badge variant="outline">只读</Badge> : null}
                    </div>
                    {course.versionDescription ? (
                        <p className="max-w-3xl text-sm leading-7 whitespace-pre-wrap text-muted-foreground">
                            {course.versionDescription}
                        </p>
                    ) : null}
                </div>
                <div className="flex flex-col gap-2">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="text-muted-foreground">整体进度</span>
                        <span className="font-semibold tabular-nums">{course.progress}%</span>
                    </div>
                    <Progress aria-label={`${course.versionTitle}整体进度 ${course.progress}%`} value={course.progress} />
                </div>
            </header>

            {lessons.length || tasks.length ? (
                <div className="grid gap-10 2xl:grid-cols-[minmax(0,1.15fr)_minmax(20rem,0.85fr)] 2xl:gap-14">
                    <section aria-labelledby="lesson-list-title" className="min-w-0">
                        <div className="mb-4 flex items-end justify-between gap-4">
                            <div className="flex flex-col gap-1">
                                <h2 className="text-xl font-semibold" id="lesson-list-title">
                                    课程目录
                                </h2>
                                <p className="text-sm text-muted-foreground">按顺序学习课时，完成前置内容后继续。</p>
                            </div>
                            <Badge variant="secondary">{lessons.length} 课时</Badge>
                        </div>
                        {lessons.length ? (
                            <ol className="flex flex-col divide-y divide-border border-y">
                                {lessons.map((lesson, index) => {
                                    const access = accessLabel(
                                        lesson.isOpen,
                                        lesson.opensAt,
                                        lesson.prerequisitesRemaining,
                                        course.timezone
                                    );
                                    const href = `/portal/courses/${course.offeringId}/lessons/${encodeURIComponent(lesson.slug)}`;
                                    return (
                                        <li className="flex min-w-0 items-center gap-4 py-4" key={lesson.lessonId}>
                                            <span className="grid size-10 shrink-0 place-items-center rounded-full border text-sm font-medium text-muted-foreground tabular-nums">
                                                {String(index + 1).padStart(2, "0")}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <h3 className="font-medium">{lesson.title}</h3>
                                                    <Badge variant={lesson.required ? "outline" : "secondary"}>
                                                        {lesson.required ? "必修" : "选修"}
                                                    </Badge>
                                                    {lesson.completed ? (
                                                        <Badge variant="secondary">
                                                            <CircleCheck aria-hidden="true" data-icon="inline-start" />
                                                            已完成
                                                        </Badge>
                                                    ) : null}
                                                </div>
                                                {access ? <p className="mt-1 text-sm text-muted-foreground">{access}</p> : null}
                                            </div>
                                            {lesson.isOpen ? (
                                                <Link
                                                    aria-label={`进入课时：${lesson.title}`}
                                                    className={cn(
                                                        buttonVariants({
                                                            variant: lesson.completed ? "ghost" : "outline",
                                                            className: "min-h-11 shrink-0",
                                                        })
                                                    )}
                                                    href={href}>
                                                    {readOnly ? "查看课时" : lesson.completed ? "复习课时" : "开始学习"}
                                                    <ArrowRight aria-hidden="true" data-icon="inline-end" />
                                                </Link>
                                            ) : (
                                                <LockKeyhole
                                                    aria-label="课时未开放"
                                                    className="shrink-0 text-muted-foreground"
                                                />
                                            )}
                                        </li>
                                    );
                                })}
                            </ol>
                        ) : (
                            <Empty className="min-h-40 rounded-xl border border-dashed">
                                <EmptyHeader>
                                    <EmptyTitle>暂时没有课时</EmptyTitle>
                                    <EmptyDescription>课程内容准备好后会显示在这里。</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}
                    </section>

                    <section aria-labelledby="task-list-title" className="min-w-0">
                        <div className="mb-4 flex items-end justify-between gap-4">
                            <div className="flex flex-col gap-1">
                                <h2 className="text-xl font-semibold" id="task-list-title">
                                    项目实训
                                </h2>
                                <p className="text-sm text-muted-foreground">把学到的内容应用到练习中。</p>
                            </div>
                            <NotebookPen aria-hidden="true" className="text-muted-foreground" />
                        </div>
                        {tasks.length ? (
                            <ul className="flex flex-col divide-y divide-border border-y">
                                {tasks.map((task) => {
                                    const access = accessLabel(task.isOpen, task.opensAt, 0, course.timezone);
                                    const due = formatDate(task.dueAt, course.timezone);
                                    return (
                                        <li className="flex flex-col gap-3 py-4" key={task.taskId}>
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="flex min-w-0 flex-col gap-1">
                                                    <h3 className="font-medium">{task.title}</h3>
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <Badge variant={task.required ? "outline" : "secondary"}>
                                                            {task.required ? "必修" : "选修"}
                                                        </Badge>
                                                        {due ? (
                                                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                                                <CalendarClock aria-hidden="true" />
                                                                截止 {due}
                                                            </span>
                                                        ) : null}
                                                    </div>
                                                </div>
                                                {task.isOpen ? (
                                                    <Link
                                                        aria-label={`打开实训：${task.title}`}
                                                        className={cn(
                                                            buttonVariants({
                                                                variant: "outline",
                                                                className: "min-h-11 shrink-0",
                                                            })
                                                        )}
                                                        href={`/portal/courses/${course.offeringId}/tasks/${encodeURIComponent(task.slug)}`}>
                                                        打开实训
                                                        <ArrowRight aria-hidden="true" data-icon="inline-end" />
                                                    </Link>
                                                ) : (
                                                    <LockKeyhole
                                                        aria-label="实训未开放"
                                                        className="shrink-0 text-muted-foreground"
                                                    />
                                                )}
                                            </div>
                                            {access ? <p className="text-sm text-muted-foreground">{access}</p> : null}
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : (
                            <Empty className="min-h-40 rounded-xl border border-dashed">
                                <EmptyHeader>
                                    <EmptyTitle>暂时没有实训</EmptyTitle>
                                    <EmptyDescription>这门课程目前没有项目实训。</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}
                    </section>
                </div>
            ) : (
                <Empty className="min-h-56 rounded-xl border border-dashed">
                    <EmptyHeader>
                        <span className="mb-2 grid size-11 place-items-center rounded-lg bg-muted text-muted-foreground">
                            <BookOpenCheck aria-hidden="true" />
                        </span>
                        <EmptyTitle>课程内容正在准备</EmptyTitle>
                        <EmptyDescription>这门课程暂时没有可查看的内容。</EmptyDescription>
                    </EmptyHeader>
                </Empty>
            )}
        </div>
    );
}
