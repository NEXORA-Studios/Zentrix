import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { ApiClientError } from "@zentrix/package-api_client";
import type { TeacherCourseDetail, TeacherCourseVersionSummary } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { buttonVariants } from "@zentrix/package-shadcn_ui/components/button";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { cn } from "@zentrix/package-shadcn_ui/lib/utils";
import { LessonCheckForm, LessonForm } from "@/components/course-forms";
import { LessonPreviewTabs } from "@/components/lesson-preview-tabs";
import { MarkdownContent } from "@/components/markdown-content";
import { requireTeacher } from "@/lib/teacher-session";
import { teacherAuthorization } from "@/lib/workspace";
import { formatDateTime } from "@/lib/format";

export async function TeacherLessonRoute({
    courseId,
    versionId,
    lessonId,
}: {
    courseId: string;
    versionId: string;
    lessonId: string;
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
                    <AlertTitle>章节暂时无法读取</AlertTitle>
                    <AlertDescription>课程内容读取失败，请稍后刷新重试。</AlertDescription>
                </ToastAlert>
            </div>
        );
    }

    const lesson =
        lessonId === "new" ? undefined : detail.lessons.find((item) => item.id === lessonId || item.slug === lessonId);
    if (lessonId !== "new" && !lesson) notFound();
    const latestVersion = versions[0];
    const editable = teacherAuthorization(access, "personal") === "enabled" && latestVersion?.id === versionId && detail.version.status === "draft";
    if (lessonId === "new" && !editable) notFound();

    const courseHref = `/portal/courses/${courseId}`;
    const versionHref = `${courseHref}/${versionId}`;
    const editHref = `${versionHref}/edit`;
    const pageTitle = lessonId === "new" ? "新增章节" : `${editable ? "编辑章节" : "预览章节"}：${lesson?.title}`;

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
                    {lesson ? (
                        <Badge variant={lesson.required ? "outline" : "secondary"}>{lesson.required ? "必修" : "选修"}</Badge>
                    ) : null}
                    {lesson?.check ? <Badge variant="secondary">{lesson.check.questions.length} 道检测题</Badge> : null}
                </div>
                {!editable && lesson ? (
                    <p className="text-sm text-muted-foreground">只读预览。章节正文与检测配置不可修改。</p>
                ) : null}
            </header>

            {editable ? (
                <div className="flex flex-col gap-8">
                    <LessonForm lesson={lesson} nextPosition={detail.lessons.length} versionId={versionId} />
                    {lesson ? (
                        <div className="border-t pt-6">
                            <LessonCheckForm lesson={lesson} versionId={versionId} />
                        </div>
                    ) : null}
                </div>
            ) : lesson ? (
                <div className="flex flex-col gap-5">
                    <p className="text-sm text-muted-foreground">
                        开放时间：{formatDateTime(lesson.availableFrom) ?? "不限制"}
                    </p>
                    <LessonPreviewTabs
                        content={<MarkdownContent source={lesson.contentMarkdown} />}
                        questions={
                            lesson.check?.questions.map((question) => (
                                <article className="flex flex-col gap-3" key={question.id}>
                                    <div className="text-sm font-medium">{question.promptMarkdown}</div>
                                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                        <Badge variant="secondary">
                                            {question.kind === "python"
                                                ? "Python 编程题"
                                                : question.kind === "multiple_choice"
                                                  ? "多选题"
                                                  : question.kind === "single_choice"
                                                    ? "单选题"
                                                    : "判断题"}
                                        </Badge>
                                        <span>{question.points} 分</span>
                                    </div>
                                    {question.options.length ? (
                                        <ul className="flex flex-col gap-2">
                                            {question.options.map((option) => (
                                                <li className="rounded-md border px-3 py-2 text-sm" key={option.id}>
                                                    {option.id}&#x3000;{option.label}
                                                </li>
                                            ))}
                                        </ul>
                                    ) : null}
                                </article>
                            )) ?? []
                        }
                    />
                </div>
            ) : null}
        </div>
    );
}
