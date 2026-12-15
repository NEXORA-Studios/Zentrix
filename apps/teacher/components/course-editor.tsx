"use client";

import { ClipboardList, FilePlus2, Layers, NotebookPen, ShieldCheck } from "lucide-react";

import type { TeacherCourseDetail } from "@zentrix/api-client/types";
import { Badge } from "@zentrix/ui/components/badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/ui/components/empty";
import { Separator } from "@zentrix/ui/components/separator";
import { CourseItemDialog } from "@/components/course-item-dialog";
import { CourseInfoForm, LessonCheckForm, LessonForm, SubmitReviewForm, TaskForm } from "@/components/course-forms";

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
    const nextLessonPosition = lessons.length ? Math.max(...lessons.map((lesson) => lesson.position)) + 1 : 0;
    const nextTaskPosition = tasks.length ? Math.max(...tasks.map((task) => task.position)) + 1 : 0;

    return (
        <div className="flex flex-col gap-10">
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

            <section aria-labelledby="lessons-title">
                <SectionHeader
                    badge={<Badge variant="secondary">{lessons.length} 个章节</Badge>}
                    description="点击章节，在弹窗中编辑正文与章节检测。"
                    icon={<ClipboardList aria-hidden="true" />}
                    id="lessons-title"
                    title="章节"
                />
                {lessons.length ? (
                    <ul className="flex flex-col">
                        {lessons.map((lesson) => (
                            <li key={lesson.id}>
                                <CourseItemDialog
                                    title={`编辑章节：${lesson.title}`}
                                    description="正文与章节检测分别保存，必修章节需要配置检测。"
                                    trigger={
                                        <span className="flex min-w-0 flex-wrap items-center gap-2">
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
                                        </span>
                                    }>
                                    <div className="flex flex-col gap-8">
                                        <LessonForm lesson={lesson} nextPosition={nextLessonPosition} versionId={versionId} />
                                        <Separator />
                                        <section aria-labelledby={`lesson-check-${lesson.id}`} className="flex flex-col gap-4">
                                            <h3 className="text-base font-semibold" id={`lesson-check-${lesson.id}`}>
                                                章节检测
                                            </h3>
                                            <LessonCheckForm lesson={lesson} versionId={versionId} />
                                        </section>
                                    </div>
                                </CourseItemDialog>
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

                <CourseItemDialog
                    title="新增章节"
                    description="先保存章节，再从章节列表打开并配置检测。"
                    variant="add"
                    trigger={
                        <>
                            <FilePlus2 aria-hidden="true" />
                            <span>新增章节</span>
                        </>
                    }>
                    <LessonForm nextPosition={nextLessonPosition} versionId={versionId} />
                </CourseItemDialog>
            </section>

            <section aria-labelledby="tasks-title">
                <SectionHeader
                    badge={<Badge variant="secondary">{tasks.length} 个实训</Badge>}
                    description="点击实训，在弹窗中配置 Notebook 模板、测试与评分方式。"
                    icon={<NotebookPen aria-hidden="true" />}
                    id="tasks-title"
                    title="实训任务"
                />
                {tasks.length ? (
                    <ul className="flex flex-col">
                        {tasks.map((task) => (
                            <li key={task.id}>
                                <CourseItemDialog
                                    title={`编辑实训：${task.title}`}
                                    description="配置实训说明、Notebook 模板、自动测试与评分量规。"
                                    trigger={
                                        <span className="flex min-w-0 flex-wrap items-center gap-2">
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
                                        </span>
                                    }>
                                    <TaskForm nextPosition={nextTaskPosition} task={task} versionId={versionId} />
                                </CourseItemDialog>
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

                <CourseItemDialog
                    title="新增实训"
                    description="配置实训说明、Notebook 模板、自动测试与评分量规。"
                    variant="add"
                    trigger={
                        <>
                            <FilePlus2 aria-hidden="true" />
                            <span>新增实训</span>
                        </>
                    }>
                    <TaskForm nextPosition={nextTaskPosition} versionId={versionId} />
                </CourseItemDialog>
            </section>

            <section aria-labelledby="publish-title" className="border-t pt-8">
                <SectionHeader
                    description="提交后版本将锁定，等待管理员审核。"
                    icon={<ShieldCheck aria-hidden="true" />}
                    id="publish-title"
                    title="发布前检查"
                />
                <div className="max-w-3xl">
                    <SubmitReviewForm courseId={detail.course.id} validation={detail.validation} />
                </div>
            </section>
        </div>
    );
}
