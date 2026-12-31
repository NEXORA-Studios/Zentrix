import Link from "next/link";
import { ArrowRight, BookOpenText, CircleAlert, FilePlus2, PenLine } from "lucide-react";

import type { TeacherCourseSummary } from "@zentrix/package-api_client/types";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { Button, buttonVariants } from "@zentrix/package-shadcn_ui/components/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@zentrix/package-shadcn_ui/components/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";
import { cn } from "@zentrix/package-shadcn_ui/lib/utils";
import { CreateCourseForm } from "@/components/create-course-form";
import { courseStatusLabel, formatDate } from "@/lib/format";

const STATUS_ORDER = ["draft", "in_review", "published", "withdrawn"] as const;

export function TeacherCourses({
    courses,
    error,
    notice,
    readOnly,
}: {
    courses: TeacherCourseSummary[];
    error?: string;
    readOnly: boolean;
    notice?: string;
}) {
    const counts = STATUS_ORDER.map((status) => ({
        status,
        count: courses.filter((course) => course.status === status).length,
    }));

    return (
        <div className="flex w-full flex-col gap-8 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-col gap-2">
                    <p className="flex items-center gap-2 text-sm font-medium text-primary">
                        <BookOpenText aria-hidden="true" />
                        课程建设
                    </p>
                    <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">我的课程</h1>
                    <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                        维护章节、检测与 Notebook 实训，提交审核后由平台管理员发布。
                    </p>
                </div>
                {!readOnly ? (
                    <Dialog>
                        <DialogTrigger
                            render={
                                <Button size="lg">
                                    <FilePlus2 aria-hidden="true" data-icon="inline-start" />
                                    创建课程
                                </Button>
                            }
                        />
                        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
                            <DialogHeader>
                                <DialogTitle>创建课程</DialogTitle>
                                <DialogDescription>
                                    课程标识用于路由与内容目录，创建后仍可修改。初始版本为草稿。
                                </DialogDescription>
                            </DialogHeader>
                            <CreateCourseForm />
                        </DialogContent>
                    </Dialog>
                ) : null}
            </header>

            {error ? (
                <ToastAlert role="alert" variant="destructive">
                    <CircleAlert aria-hidden="true" />
                    <AlertTitle>课程数据暂时无法读取</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </ToastAlert>
            ) : null}

            {notice ? (
                <ToastAlert>
                    <CircleAlert aria-hidden="true" />
                    <AlertDescription>{notice}</AlertDescription>
                </ToastAlert>
            ) : null}

            {courses.length ? (
                <section
                    aria-label="课程状态统计"
                    className="grid grid-cols-2 divide-x divide-y rounded-xl border bg-card sm:grid-cols-4 sm:divide-y-0">
                    {counts.map((item) => (
                        <div className="flex flex-col gap-1 px-5 py-4" key={item.status}>
                            <span className="text-2xl font-semibold tabular-nums">{item.count}</span>
                            <span className="text-xs text-muted-foreground">{courseStatusLabel(item.status).label}</span>
                        </div>
                    ))}
                </section>
            ) : null}

            <section aria-labelledby="course-list-title" className="min-w-0">
                <div className="mb-4 flex flex-col gap-1">
                    <h2 className="text-lg font-semibold" id="course-list-title">
                        课程列表
                    </h2>
                    <p className="text-sm text-muted-foreground">按最近更新时间排列。</p>
                </div>
                {courses.length ? (
                    <ul className="flex flex-col divide-y divide-border border-y">
                        {courses.map((course) => {
                            const status = courseStatusLabel(course.status);
                            return (
                                <li
                                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                                    key={course.id}>
                                    <div className="flex min-w-0 flex-col gap-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h3 className="font-medium">{course.title}</h3>
                                            <Badge variant={status.tone}>{status.label}</Badge>
                                        </div>
                                        <p className="truncate font-mono text-xs text-muted-foreground">{course.slug}</p>
                                        {course.summary ? (
                                            <p className="line-clamp-2 max-w-3xl text-sm text-muted-foreground">
                                                {course.summary}
                                            </p>
                                        ) : null}
                                        <p className="text-xs text-muted-foreground">
                                            更新于 {formatDate(course.updatedAt) ?? "—"}
                                        </p>
                                    </div>
                                    <Link
                                        aria-label={`编辑课程：${course.title}`}
                                        className={cn(buttonVariants({ variant: "outline", className: "min-h-11 shrink-0" }))}
                                        href={`/courses/${course.id}`}>
                                        <PenLine aria-hidden="true" data-icon="inline-start" />
                                        编辑课程
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <Empty className="min-h-64 rounded-xl border border-dashed">
                        <EmptyHeader>
                            <span className="mb-2 grid size-11 place-items-center rounded-lg bg-muted text-muted-foreground">
                                <BookOpenText aria-hidden="true" />
                            </span>
                            <EmptyTitle>还没有课程</EmptyTitle>
                            <EmptyDescription>点击「创建课程」开始建设第一门课程。</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                )}
            </section>

            <p className="text-sm text-muted-foreground">
                <Link className="underline underline-offset-4 hover:text-foreground" href="/workspace/personal/classes">
                    前往我的班级
                </Link>{" "}
                <ArrowRight aria-hidden="true" className="inline size-3.5" /> 为班级安排已发布的课程版本。
            </p>
        </div>
    );
}
