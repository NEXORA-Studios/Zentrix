import Link from "@/components/student-link";
import { BookOpen, CheckCircle2, GraduationCap, LibraryBig } from "lucide-react";

import type { StudentCourseSummary } from "@zentrix/package-api_client/types";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { buttonVariants } from "@zentrix/package-shadcn_ui/components/button";
import { cn } from "@zentrix/package-shadcn_ui/lib/utils";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@zentrix/package-shadcn_ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";
import { Progress } from "@zentrix/package-shadcn_ui/components/progress";

function CourseStatus({ status }: { status: string }) {
    if (status === "completed") return <Badge variant="secondary">已完成</Badge>;
    if (status === "disabled") return <Badge variant="outline">暂不可用</Badge>;
    return <Badge>进行中</Badge>;
}

export function StudentCourses({ courses, error }: { courses: StudentCourseSummary[]; error?: string }) {
    const activeCourses = courses.filter((course) => course.offeringStatus === "active").length;
    const completedCourses = courses.filter((course) => course.offeringStatus === "completed").length;

    return (
        <section
            aria-labelledby="courses-title"
            className="flex w-full flex-col gap-8 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_28rem] xl:items-center xl:gap-8">
                <header className="flex min-w-0 flex-col gap-2">
                    <p className="flex items-center gap-2 text-sm font-medium text-primary">
                        <LibraryBig aria-hidden="true" />
                        学习安排
                    </p>
                    <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl" id="courses-title">
                        我的课程
                    </h1>
                    <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                        按自己的节奏完成必修课时，课程进度会在这里持续更新。
                    </p>
                </header>

                {courses.length ? (
                    <div
                        aria-label="课程统计"
                        className="grid w-full grid-cols-2 divide-x rounded-xl border bg-card sm:max-w-md xl:justify-self-end">
                        <div className="flex items-center gap-3 px-4 py-3 sm:px-5">
                            <BookOpen aria-hidden="true" className="text-primary" />
                            <div className="flex flex-col gap-0.5">
                                <span className="text-xl font-semibold tabular-nums">{activeCourses}</span>
                                <span className="text-xs text-muted-foreground">进行中的课程</span>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 px-4 py-3 sm:px-5">
                            <CheckCircle2 aria-hidden="true" className="text-muted-foreground" />
                            <div className="flex flex-col gap-0.5">
                                <span className="text-xl font-semibold tabular-nums">{completedCourses}</span>
                                <span className="text-xs text-muted-foreground">已完成课程</span>
                            </div>
                        </div>
                    </div>
                ) : null}
            </div>

            {error ? (
                <ToastAlert role="alert" variant="destructive">
                    <AlertTitle>课程信息暂时无法读取</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </ToastAlert>
            ) : courses.length ? (
                <ul className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
                    {courses.map((course) => (
                        <li key={course.offeringId}>
                            <Card className="h-full gap-5 transition-colors hover:border-primary/30">
                                <CardHeader className="gap-3">
                                    <div className="flex items-start justify-between gap-4">
                                        <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                                            <GraduationCap aria-hidden="true" />
                                        </span>
                                        <CourseStatus status={course.offeringStatus} />
                                    </div>
                                    <div className="flex flex-col gap-1.5">
                                        <CardTitle className="text-lg">{course.versionTitle}</CardTitle>
                                        <CardDescription>
                                            {course.className} · 第 {course.versionNumber} 版
                                        </CardDescription>
                                    </div>
                                </CardHeader>
                                <CardContent className="mt-auto flex flex-col gap-2">
                                    <div className="flex items-center justify-between gap-3 text-sm">
                                        <span className="text-muted-foreground">必修课时</span>
                                        <span className="font-medium tabular-nums">
                                            {course.completedLessons} / {course.requiredLessons}
                                            <span className="ms-2 text-muted-foreground">{course.progress}%</span>
                                        </span>
                                    </div>
                                    <Progress
                                        aria-label={`${course.versionTitle}必修课时进度 ${course.progress}%`}
                                        value={course.progress}
                                    />
                                    {course.requiredLessons === 0 ? (
                                        <p className="text-xs text-muted-foreground">这门课程暂未安排必修课时。</p>
                                    ) : null}
                                </CardContent>
                                <CardFooter>
                                    <Link
                                        className={cn(buttonVariants({ className: "min-h-11 w-full" }))}
                                        href={`/portal/courses/${course.offeringId}`}>
                                        {course.offeringStatus === "completed" ? "查看课程" : "进入课程"}
                                    </Link>
                                </CardFooter>
                            </Card>
                        </li>
                    ))}
                </ul>
            ) : (
                <Empty className="min-h-64 rounded-xl border border-dashed">
                    <EmptyHeader>
                        <span className="mb-2 grid size-11 place-items-center rounded-lg bg-muted text-muted-foreground">
                            <GraduationCap aria-hidden="true" />
                        </span>
                        <EmptyTitle>还没有课程安排</EmptyTitle>
                        <EmptyDescription>管理员完成班级与课程安排后，课程会显示在这里。</EmptyDescription>
                    </EmptyHeader>
                </Empty>
            )}
        </section>
    );
}
