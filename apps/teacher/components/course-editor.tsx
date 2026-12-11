"use client";

import { ChevronDown, ClipboardList, FilePlus2, Layers, NotebookPen, ShieldCheck } from "lucide-react";

import type { TeacherCourseDetail } from "@zentrix/api-client/types";
import { Badge } from "@zentrix/ui/components/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@zentrix/ui/components/collapsible";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/ui/components/empty";
import { Separator } from "@zentrix/ui/components/separator";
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
                    <h2 className="text-xl font-semibold" id={id}>
                        {title}
                    </h2>
                    <p className="text-sm text-muted-foreground">{description}</p>
                </div>
            </div>
            {badge}
        </div>
    );
}

function DisclosureTrigger({ children }: { children: React.ReactNode }) {
    return (
        <CollapsibleTrigger className="flex min-h-12 w-full items-center justify-between gap-3 border-y py-3 text-start transition-colors hover:bg-muted/50 [&[data-panel-open]>svg]:rotate-180">
            {children}
            <ChevronDown aria-hidden="true" className="shrink-0 text-muted-foreground transition-transform" />
        </CollapsibleTrigger>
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
                    description="章节内容按排序展示，必修章节需要配置检测。"
                    icon={<ClipboardList aria-hidden="true" />}
                    id="lessons-title"
                    title="章节"
                />
                {lessons.length ? (
                    <ul className="flex flex-col">
                        {lessons.map((lesson) => (
                            <li key={lesson.id}>
                                <Collapsible>
                                    <DisclosureTrigger>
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
                                    </DisclosureTrigger>
                                    <CollapsibleContent keepMounted>
                                        <div className="flex flex-col gap-8 py-6">
                                            <LessonForm
                                                lesson={lesson}
                                                nextPosition={nextLessonPosition}
                                                versionId={versionId}
                                            />
                                            <Separator />
                                            <div className="flex flex-col gap-4">
                                                <h3 className="text-base font-semibold">章节检测</h3>
                                                <LessonCheckForm lesson={lesson} versionId={versionId} />
                                            </div>
                                        </div>
                                    </CollapsibleContent>
                                </Collapsible>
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

                <Collapsible className="mt-4 rounded-xl border border-dashed">
                    <CollapsibleTrigger className="flex min-h-12 w-full items-center justify-center gap-2 px-4 text-sm font-medium [&[data-panel-open]>svg]:rotate-180">
                        <FilePlus2 aria-hidden="true" />
                        新增章节
                        <ChevronDown aria-hidden="true" className="text-muted-foreground transition-transform" />
                    </CollapsibleTrigger>
                    <CollapsibleContent keepMounted>
                        <div className="border-t p-5">
                            <LessonForm nextPosition={nextLessonPosition} versionId={versionId} />
                        </div>
                    </CollapsibleContent>
                </Collapsible>
            </section>

            <section aria-labelledby="tasks-title">
                <SectionHeader
                    badge={<Badge variant="secondary">{tasks.length} 个实训</Badge>}
                    description="配置 Notebook 模板、自动测试与评分方式。"
                    icon={<NotebookPen aria-hidden="true" />}
                    id="tasks-title"
                    title="实训任务"
                />
                {tasks.length ? (
                    <ul className="flex flex-col">
                        {tasks.map((task) => (
                            <li key={task.id}>
                                <Collapsible>
                                    <DisclosureTrigger>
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
                                    </DisclosureTrigger>
                                    <CollapsibleContent keepMounted>
                                        <div className="py-6">
                                            <TaskForm nextPosition={nextTaskPosition} task={task} versionId={versionId} />
                                        </div>
                                    </CollapsibleContent>
                                </Collapsible>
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

                <Collapsible className="mt-4 rounded-xl border border-dashed">
                    <CollapsibleTrigger className="flex min-h-12 w-full items-center justify-center gap-2 px-4 text-sm font-medium [&[data-panel-open]>svg]:rotate-180">
                        <FilePlus2 aria-hidden="true" />
                        新增实训
                        <ChevronDown aria-hidden="true" className="text-muted-foreground transition-transform" />
                    </CollapsibleTrigger>
                    <CollapsibleContent keepMounted>
                        <div className="border-t p-5">
                            <TaskForm nextPosition={nextTaskPosition} versionId={versionId} />
                        </div>
                    </CollapsibleContent>
                </Collapsible>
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
