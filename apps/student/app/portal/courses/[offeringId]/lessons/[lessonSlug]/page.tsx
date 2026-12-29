import Link from "@/components/student-link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Download, LockKeyhole } from "lucide-react";

import type { StudentLessonDetail } from "@zentrix/package-api_client/types";
import { ApiClientError } from "@zentrix/package-api_client";
import { Alert, AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import {
    Attachment,
    AttachmentContent,
    AttachmentDescription,
    AttachmentMedia,
    AttachmentTitle,
    AttachmentTrigger,
} from "@zentrix/package-shadcn_ui/components/attachment";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { buttonVariants } from "@zentrix/package-shadcn_ui/components/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@zentrix/package-shadcn_ui/components/tabs";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";
import { cn } from "@zentrix/package-shadcn_ui/lib/utils";
import { LessonCheckForm } from "@/components/lesson-check-form";
import { MarkdownContent } from "@/components/markdown-content";
import { requireStudent } from "@/lib/student-session";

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

function LockedLesson({
    offeringId,
    title,
    opensAt,
    prerequisitesRemaining,
    timezone,
}: {
    offeringId: string;
    title: string;
    opensAt: string | null;
    prerequisitesRemaining: number;
    timezone: string;
}) {
    const openDate = formatDate(opensAt, timezone);
    return (
        <div className="mx-auto flex w-full flex-col gap-8 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <Link
                className={cn(buttonVariants({ variant: "ghost", className: "min-h-11 w-fit px-2" }))}
                href={`/portal/courses/${offeringId}`}>
                <ArrowLeft aria-hidden="true" data-icon="inline-start" />
                返回课程
            </Link>
            <Empty className="min-h-72 rounded-xl border border-dashed">
                <EmptyHeader>
                    <span className="mb-2 grid size-12 place-items-center rounded-xl bg-muted text-muted-foreground">
                        <LockKeyhole aria-hidden="true" />
                    </span>
                    <EmptyTitle>{title}</EmptyTitle>
                    <EmptyDescription>
                        {prerequisitesRemaining > 0
                            ? `完成 ${prerequisitesRemaining} 个前置课时后，这部分内容会开放。`
                            : openDate
                              ? `本课将在 ${openDate} 开放。`
                              : "完成前置章节后将开放。"}
                    </EmptyDescription>
                </EmptyHeader>
            </Empty>
        </div>
    );
}

export default async function LessonPage({ params }: { params: Promise<{ offeringId: string; lessonSlug: string }> }) {
    const { offeringId, lessonSlug } = await params;
    const { api } = await requireStudent();
    let lesson: StudentLessonDetail;
    try {
        lesson = await api.student.lesson(offeringId, lessonSlug);
    } catch (error) {
        if (error instanceof ApiClientError && (error.status === 404 || error.code === "not_found")) notFound();
        return (
            <div className="mx-auto flex w-full flex-col gap-4 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
                <Link className={buttonVariants({ variant: "ghost", className: "w-fit" })} href={`/portal/courses/${offeringId}`}>
                    <ArrowLeft aria-hidden="true" data-icon="inline-start" />
                    返回课程
                </Link>
                <Alert role="alert" variant="destructive">
                    <AlertTitle>课程内容暂时无法读取</AlertTitle>
                    <AlertDescription>课程内容读取失败，请稍后刷新重试。</AlertDescription>
                </Alert>
            </div>
        );
    }

    if (!lesson.isOpen) {
        return (
            <LockedLesson
                offeringId={offeringId}
                title={lesson.lesson.title}
                opensAt={lesson.opensAt}
                prerequisitesRemaining={lesson.prerequisitesRemaining}
                timezone={lesson.timezone}
            />
        );
    }

    const readOnly = lesson.readOnly !== false;
    const check = lesson.check;

    return (
        <div className="mx-auto flex w-full flex-col gap-8 px-5 py-8 md:gap-10 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <Link
                className={cn(buttonVariants({ variant: "ghost", className: "min-h-11 w-fit px-2" }))}
                href={`/portal/courses/${offeringId}`}>
                <ArrowLeft aria-hidden="true" data-icon="inline-start" />
                返回课程
            </Link>

            <header className="flex flex-col gap-3 border-b pb-6">
                <p className="text-sm text-muted-foreground">
                    {lesson.courseTitle} · {lesson.className}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{lesson.lesson.title}</h1>
                    {readOnly ? <Badge variant="outline">只读</Badge> : null}
                    {lesson.completedAt ? (
                        <Badge variant="secondary">
                            <CheckCircle2 aria-hidden="true" data-icon="inline-start" />
                            检测通过
                        </Badge>
                    ) : null}
                </div>
            </header>

            <Tabs defaultValue="content" className="min-w-0 gap-6">
                <TabsList aria-label="课时内容" variant="line" className="min-h-11">
                    <TabsTrigger value="content" className="min-h-11 px-4">
                        正文与资料
                    </TabsTrigger>
                    <TabsTrigger value="check" className="min-h-11 px-4">
                        章节检测
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="content" keepMounted className="min-w-0 data-hidden:hidden">
                    <div className="flex min-w-0 flex-col gap-8">
                        <article aria-labelledby="lesson-content-title" className="max-w-4xl min-w-0">
                            <h2 className="sr-only" id="lesson-content-title">
                                课时正文
                            </h2>
                            <MarkdownContent source={lesson.contentMarkdown} />
                        </article>

                        {lesson.files.length ? (
                            <section aria-labelledby="lesson-files-title" className="flex flex-col gap-4 border-t pt-6">
                                <div className="flex flex-col gap-1">
                                    <h2 className="text-lg font-semibold" id="lesson-files-title">
                                        课程资料
                                    </h2>
                                    <p className="text-sm text-muted-foreground">本课提供的附件与参考资料。</p>
                                </div>
                                <div className="flex flex-wrap gap-3">
                                    {lesson.files.map((file) => (
                                        <Attachment className="min-h-14" key={`${file.name}-${file.url}`}>
                                            <AttachmentMedia>
                                                <Download aria-hidden="true" />
                                            </AttachmentMedia>
                                            <AttachmentContent>
                                                <AttachmentTitle>{file.name}</AttachmentTitle>
                                                <AttachmentDescription>课时附件</AttachmentDescription>
                                            </AttachmentContent>
                                            <AttachmentTrigger
                                                aria-label={`下载资料：${file.name}`}
                                                render={<a href={file.url} rel="noreferrer" target="_blank" />}
                                            />
                                        </Attachment>
                                    ))}
                                </div>
                            </section>
                        ) : null}
                    </div>
                </TabsContent>

                <TabsContent value="check" keepMounted className="min-w-0 data-hidden:hidden">
                    <section aria-labelledby="lesson-check-title" className="flex min-w-0 flex-col gap-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="flex flex-col gap-1">
                                <h2 className="text-lg font-semibold" id="lesson-check-title">
                                    {check?.title || "章节检测"}
                                </h2>
                                <p className="text-sm text-muted-foreground">完成检测，确认已经掌握本章节内容。</p>
                            </div>
                            {check?.questions.length ? (
                                <p className="text-sm text-muted-foreground">
                                    通过分数：{check.passingScore}%{check.hasProgrammingQuestion ? " · 含编程题" : ""}
                                </p>
                            ) : null}
                        </div>
                        {check?.questions.length ? (
                            <LessonCheckForm
                                key={`${offeringId}:${check.id}`}
                                readOnly={readOnly}
                                offeringId={offeringId}
                                lessonSlug={lessonSlug}
                                check={check}
                            />
                        ) : (
                            <Empty className="min-h-36 rounded-lg border border-dashed">
                                <EmptyHeader>
                                    <EmptyTitle>本章节暂无检测</EmptyTitle>
                                    <EmptyDescription>可以先继续阅读课程内容。</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}
                    </section>
                </TabsContent>
            </Tabs>
        </div>
    );
}
