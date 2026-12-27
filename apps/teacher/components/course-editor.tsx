"use client";

import { ClipboardList, FilePlus2, Layers, NotebookPen, ShieldCheck } from "lucide-react";
import Link from "next/link";

import type { TeacherCourseDetail } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@zentrix/package-shadcn_ui/components/tabs";
import { CourseInfoForm, SubmitReviewForm } from "@/components/course-forms";

function SectionHeader({
    id,
    icon,
    title,
    description,
    badge,
}: {
    id: string;
    icon: React.ReactNode;
    title: string;
    description: string;
    badge?: React.ReactNode;
}) {
    return (
        <div className="mb-4 flex items-end justify-between gap-4">
            <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-foreground">{icon}</span>
                <div className="flex flex-col gap-1">
                    <h3 className="text-xl font-semibold" id={id}>
                        {title}
                    </h3>
                    <p className="text-sm text-muted-foreground">{description}</p>
                </div>
            </div>
            {badge}
        </div>
    );
}

export function CourseEditor({ detail }: { detail: TeacherCourseDetail }) {
    const versionId = detail.version.id;
    const lessons = [...detail.lessons].sort((left, right) => left.position - right.position);
    const tasks = [...detail.tasks].sort((left, right) => left.position - right.position);
    const lessonHref = (lessonId: string) => `/portal/courses/${detail.course.id}/${versionId}/edit/lessons/${lessonId}`;
    const taskHref = (taskId: string) => `/portal/courses/${detail.course.id}/${versionId}/edit/tasks/${taskId}`;

    return (
        <Tabs className="min-w-0 gap-6" defaultValue="basic">
            <TabsList aria-label="课程草稿编辑" className="min-h-11 w-full max-w-full flex-wrap" variant="line">
                <TabsTrigger className="min-h-11 px-4" value="basic">
                    基础信息
                </TabsTrigger>
                <TabsTrigger className="min-h-11 px-4" value="content">
                    内容
                </TabsTrigger>
                <TabsTrigger className="min-h-11 px-4" value="publish">
                    发布前检查
                </TabsTrigger>
            </TabsList>
            <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="basic">
                <section aria-labelledby="course-info-title">
                    <SectionHeader
                        description="课程名称、标识与当前草稿版本的说明。"
                        icon={<Layers aria-hidden="true" />}
                        id="course-info-title"
                        title="课程信息"
                    />
                    <div className="max-w-4xl">
                        <CourseInfoForm
                            courseId={detail.course.id}
                            initial={{
                                title: detail.course.title,
                                slug: detail.course.slug,
                                summary: detail.course.summary,
                                versionTitle: detail.version.title,
                                description: detail.version.description,
                            }}
                        />
                    </div>
                </section>
            </TabsContent>
            <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="content">
                <div className="flex flex-col gap-10">
                    <section aria-labelledby="lessons-title">
                        <SectionHeader
                            badge={<Badge variant="secondary">{lessons.length} 个章节</Badge>}
                            description="打开章节专属页面编辑章节设置、正文与检测。"
                            icon={<ClipboardList aria-hidden="true" />}
                            id="lessons-title"
                            title="章节"
                        />
                        {lessons.length ? (
                            <ul className="flex flex-col">
                                {lessons.map((lesson) => (
                                    <li key={lesson.id}>
                                        <Link
                                            aria-label={`编辑章节：${lesson.title}`}
                                            className="flex min-h-12 w-full flex-wrap items-center gap-2 border-y px-4 py-3 text-start hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring"
                                            href={lessonHref(lesson.id)}>
                                            <span className="text-xs text-muted-foreground tabular-nums">
                                                {String(lesson.position).padStart(2, "0")}
                                            </span>
                                            <span className="font-medium">{lesson.title}</span>
                                            <Badge variant={lesson.required ? "outline" : "secondary"}>
                                                {lesson.required ? "必修" : "选修"}
                                            </Badge>
                                            <Badge variant={lesson.check ? "secondary" : "outline"}>
                                                {lesson.check ? `${lesson.check.questions.length} 题检测` : "未配置检测"}
                                            </Badge>
                                            <span aria-hidden="true" className="ms-auto text-sm text-muted-foreground">
                                                编辑章节 →
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <Empty className="min-h-40 rounded-xl border border-dashed">
                                <EmptyHeader>
                                    <EmptyTitle>还没有章节</EmptyTitle>
                                    <EmptyDescription>先新增章节，再为必修章节配置检测。</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}

                        <Link
                            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-3 text-sm font-medium hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring"
                            href={`${lessonHref("new")}`}>
                            <FilePlus2 aria-hidden="true" />
                            <span>新增章节</span>
                        </Link>
                    </section>

                    <section aria-labelledby="tasks-title">
                        <SectionHeader
                            badge={<Badge variant="secondary">{tasks.length} 个实训</Badge>}
                            description="打开实训专属页面配置说明、Notebook 模板、自动测试与评分量规。"
                            icon={<NotebookPen aria-hidden="true" />}
                            id="tasks-title"
                            title="实训任务"
                        />
                        {tasks.length ? (
                            <ul className="flex flex-col">
                                {tasks.map((task) => (
                                    <li key={task.id}>
                                        <Link
                                            aria-label={`编辑实训：${task.title}`}
                                            className="flex min-h-12 w-full flex-wrap items-center gap-2 border-y px-4 py-3 text-start hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring"
                                            href={taskHref(task.id)}>
                                            <span className="text-xs text-muted-foreground tabular-nums">
                                                {String(task.position).padStart(2, "0")}
                                            </span>
                                            <span className="font-medium">{task.title}</span>
                                            <Badge variant={task.required ? "outline" : "secondary"}>
                                                {task.required ? "必修" : "选修"}
                                            </Badge>
                                            <span className="font-mono text-xs text-muted-foreground">
                                                {task.environmentKey ?? "未设置环境"}
                                            </span>
                                            <span aria-hidden="true" className="ms-auto text-sm text-muted-foreground">
                                                编辑实训 →
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <Empty className="min-h-40 rounded-xl border border-dashed">
                                <EmptyHeader>
                                    <EmptyTitle>还没有 Notebook 实训</EmptyTitle>
                                    <EmptyDescription>新增实训后才能安排给班级并提交审核。</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}

                        <Link
                            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-3 text-sm font-medium hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring"
                            href={taskHref("new")}>
                            <FilePlus2 aria-hidden="true" />
                            <span>新增实训</span>
                        </Link>
                    </section>
                </div>
            </TabsContent>
            <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="publish">
                <section aria-labelledby="publish-title">
                    <SectionHeader
                        description="提交后版本将锁定，等待管理员审核。"
                        icon={<ShieldCheck aria-hidden="true" />}
                        id="publish-title"
                        title="发布前检查"
                    />
                    <SubmitReviewForm courseId={detail.course.id} validation={detail.validation} />
                </section>
            </TabsContent>
        </Tabs>
    );
}
