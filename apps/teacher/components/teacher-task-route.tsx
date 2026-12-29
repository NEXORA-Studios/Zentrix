import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { ApiClientError } from "@zentrix/package-api_client";
import type { TeacherCourseDetail, TeacherCourseVersionSummary } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { buttonVariants } from "@zentrix/package-shadcn_ui/components/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@zentrix/package-shadcn_ui/components/tabs";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { cn } from "@zentrix/package-shadcn_ui/lib/utils";
import { TaskForm } from "@/components/course-forms";
import { MarkdownContent } from "@/components/markdown-content";
import { formatDateTime } from "@/lib/format";
import { requireTeacher } from "@/lib/teacher-session";
import { teacherAuthorization } from "@/lib/workspace";

function JsonSection({ title, value }: { title: string; value: unknown }) {
    return (
        <section className="flex flex-col gap-2">
            <h2 className="text-base font-semibold">{title}</h2>
            <pre className="max-h-96 overflow-auto rounded-lg bg-muted p-3 text-xs leading-5">
                {JSON.stringify(value, null, 2) ?? "—"}
            </pre>
        </section>
    );
}

export async function TeacherTaskRoute({
    courseId,
    versionId,
    taskId,
}: {
    courseId: string;
    versionId: string;
    taskId: string;
}) {
    if (![courseId, versionId].every((id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)))
        notFound();
    const { api, access } = await requireTeacher();
    let detail: TeacherCourseDetail;
    let versions: TeacherCourseVersionSummary[];
    try {
        [detail, { versions }] = await Promise.all([
            api.teacher.course(courseId, versionId),
            api.teacher.courseVersions(courseId),
        ]);
    } catch (error) {
        if (error instanceof ApiClientError && (error.status === 404 || error.code === "not_found")) notFound();
        return (
            <div className="mx-auto w-full px-5 py-8 md:px-8">
                <ToastAlert role="alert" variant="destructive">
                    <AlertTitle>实训暂时无法读取</AlertTitle>
                    <AlertDescription>课程内容读取失败，请稍后刷新重试。</AlertDescription>
                </ToastAlert>
            </div>
        );
    }

    const task = taskId === "new" ? undefined : detail.tasks.find((item) => item.id === taskId || item.slug === taskId);
    if (taskId !== "new" && !task) notFound();
    const latestVersion = versions[0];
    const editable = teacherAuthorization(access, "personal") === "enabled" && latestVersion?.id === versionId && detail.version.status === "draft";
    if (taskId === "new" && !editable) notFound();

    const courseHref = `/portal/courses/${courseId}`;
    const versionHref = `${courseHref}/${versionId}`;
    const editHref = `${versionHref}/edit`;
    const nextPosition = detail.tasks.length ? Math.max(...detail.tasks.map((item) => item.position)) + 1 : 0;
    const pageTitle = taskId === "new" ? "新增实训" : `${editable ? "编辑实训" : "预览实训"}：${task?.title}`;

    return (
        <div className="mx-auto flex w-full flex-col gap-7 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <Link
                className={cn(buttonVariants({ variant: "ghost", className: "min-h-11 w-fit px-2" }))}
                href={editable ? editHref : versionHref}>
                <ArrowLeft aria-hidden="true" data-icon="inline-start" />
                返回{editable ? "课程编辑" : "课程预览"}
            </Link>
            <header className="flex flex-col gap-3 border-b pb-6">
                <p className="text-sm text-muted-foreground">
                    {detail.course.title} · 第 {detail.version.versionNumber} 版
                </p>
                <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-3xl font-semibold tracking-tight">{pageTitle}</h1>
                    {task ? (
                        <Badge variant={task.required ? "outline" : "secondary"}>{task.required ? "必修" : "选修"}</Badge>
                    ) : null}
                    {task?.environmentKey ? (
                        <Badge variant="secondary" className="font-mono">
                            {task.environmentKey}
                        </Badge>
                    ) : null}
                </div>
                {!editable && task ? (
                    <p className="text-sm text-muted-foreground">只读预览。实训说明、Notebook 模板、测试与评分配置不可修改。</p>
                ) : null}
            </header>

            {editable ? (
                <TaskForm nextPosition={nextPosition} task={task} versionId={versionId} />
            ) : task ? (
                <div className="flex flex-col gap-6">
                    <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                        <div className="flex flex-col gap-1">
                            <dt className="text-muted-foreground">开放时间</dt>
                            <dd>{formatDateTime(task.availableFrom) ?? "不限制"}</dd>
                        </div>
                        <div className="flex flex-col gap-1">
                            <dt className="text-muted-foreground">截止时间</dt>
                            <dd>{formatDateTime(task.dueAt) ?? "不限制"}</dd>
                        </div>
                        <div className="flex flex-col gap-1">
                            <dt className="text-muted-foreground">权重</dt>
                            <dd className="tabular-nums">
                                自动 {task.autoTestWeight}% / 教师 {task.manualWeight}%
                            </dd>
                        </div>
                        <div className="flex flex-col gap-1">
                            <dt className="text-muted-foreground">通过分数</dt>
                            <dd className="tabular-nums">{task.passingScore}%</dd>
                        </div>
                    </dl>
                    <Tabs className="min-w-0 gap-5" defaultValue="instructions">
                        <TabsList aria-label="实训预览内容" className="min-h-11 w-full max-w-full flex-wrap" variant="line">
                            <TabsTrigger className="min-h-11 px-4" value="instructions">
                                实训说明
                            </TabsTrigger>
                            <TabsTrigger className="min-h-11 px-4" value="tests">
                                自动测试
                            </TabsTrigger>
                            <TabsTrigger className="min-h-11 px-4" value="rubric">
                                评分量规
                            </TabsTrigger>
                            <TabsTrigger className="min-h-11 px-4" value="notebook">
                                Notebook 模板
                            </TabsTrigger>
                        </TabsList>
                        <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="instructions">
                            {task.instructionsMarkdown ? (
                                <MarkdownContent source={task.instructionsMarkdown} />
                            ) : (
                                <p className="text-sm text-muted-foreground">教师尚未添加实训说明。</p>
                            )}
                        </TabsContent>
                        <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="tests">
                            <JsonSection title="自动测试" value={task.testConfig} />
                        </TabsContent>
                        <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="rubric">
                            <JsonSection title="评分量规" value={task.gradingRubric} />
                        </TabsContent>
                        <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="notebook">
                            <JsonSection title="Notebook 模板" value={task.notebookTemplate} />
                        </TabsContent>
                    </Tabs>
                </div>
            ) : null}
        </div>
    );
}
