import Link from "next/link";
import { ArrowLeft, ClipboardList, FilePlus2, NotebookPen } from "lucide-react";

import type { TeacherCourseDetail, TeacherCourseVersionSummary } from "@zentrix/api-client/types";
import { Badge } from "@zentrix/ui/components/badge";
import { Button, buttonVariants } from "@zentrix/ui/components/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@zentrix/ui/components/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/ui/components/empty";
import { cn } from "@zentrix/ui/lib/utils";
import { CourseItemDialog } from "@/components/course-item-dialog";
import { CourseVersionSwitcher } from "@/components/course-version-switcher";
import { CourseEditor } from "@/components/course-editor";
import { CreateVersionForm, JsonBlock, ReadOnlyQuestions } from "@/components/course-forms";
import { MarkdownContent } from "@/components/markdown-content";
import { courseStatusLabel, formatDateTime } from "@/lib/format";

export function TeacherCoursePage({
    detail,
    versions,
    mode,
}: {
    detail: TeacherCourseDetail;
    versions: TeacherCourseVersionSummary[];
    mode: "preview" | "edit";
}) {
    const versionStatus = courseStatusLabel(detail.version.status);
    const latestVersion = versions[0];
    const isLatestVersion = latestVersion?.id === detail.version.id;
    const editable = mode === "edit" && isLatestVersion && detail.version.status === "draft";
    const canCreateVersion = detail.course.status === "published" && latestVersion?.status === "published";
    const courseHref = `/portal/courses/${detail.course.id}`;
    const versionHref = `${courseHref}/${detail.version.id}`;
    const lessons = [...detail.lessons].sort((left, right) => left.position - right.position);
    const tasks = [...detail.tasks].sort((left, right) => left.position - right.position);
    const contentDescription = editable
        ? "当前展示草稿版本，可编辑课程信息、章节、检测与实训。提交审核后，版本将锁定。"
        : detail.version.status === "draft"
          ? "正在预览草稿版本，内容仅供查看。需要修改时，请使用页面顶部的「编辑当前草稿」。"
          : !isLatestVersion
            ? "正在预览历史版本，内容仅供查看。切换版本不会改变当前草稿或班级已安排的版本。"
            : canCreateVersion
              ? "当前展示已发布版本的内容，仅供查看。需要修订时，请使用页面顶部的「创建新版本」，已发布内容不受影响。"
              : detail.version.status === "in_review"
                ? "当前版本正在审核中，内容已锁定，仅供查看。"
                : "当前版本不可编辑，以下内容仅供查看。";

    return (
        <div className="flex w-full flex-col gap-8 px-5 py-8 md:gap-10 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <Link className={cn(buttonVariants({ variant: "ghost", className: "min-h-11 w-fit px-2" }))} href="/portal/courses">
                <ArrowLeft aria-hidden="true" data-icon="inline-start" />
                返回我的课程
            </Link>

            <header className="flex flex-col gap-4 border-b pb-7">
                <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    <span className="font-mono">{detail.course.slug}</span>
                    <span aria-hidden="true">·</span>
                    <span>第 {detail.version.versionNumber} 版</span>
                </p>
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex min-w-0 flex-col gap-2">
                        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{detail.course.title}</h1>
                        <p className="text-sm font-medium">{detail.version.title}</p>
                        {detail.course.summary ? (
                            <p className="max-w-3xl text-sm leading-7 whitespace-pre-wrap text-muted-foreground">
                                {detail.course.summary}
                            </p>
                        ) : null}
                    </div>
                    <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge variant={versionStatus.tone}>版本{versionStatus.label}</Badge>
                            {detail.course.status === "withdrawn" ? <Badge variant="destructive">课程已下架</Badge> : null}
                        </div>
                        {canCreateVersion ? (
                            <Dialog>
                                <DialogTrigger
                                    render={
                                        <Button className="min-h-11">
                                            <FilePlus2 aria-hidden="true" data-icon="inline-start" />
                                            创建新版本
                                        </Button>
                                    }
                                />
                                <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
                                    <DialogHeader>
                                        <DialogTitle>创建新版本</DialogTitle>
                                        <DialogDescription>
                                            新版本会从已发布版本复制章节、检测、Notebook
                                            模板、测试与评分量规。已发布内容保持在线，不受修订影响。
                                        </DialogDescription>
                                    </DialogHeader>
                                    <CreateVersionForm
                                        courseId={detail.course.id}
                                        defaultTitle={`${latestVersion.title}（修订）`}
                                    />
                                </DialogContent>
                            </Dialog>
                        ) : null}
                    </div>
                </div>
            </header>

            <section aria-labelledby="version-content-title" className="flex min-w-0 flex-col gap-6">
                <div className="flex flex-wrap items-start justify-between gap-5">
                    <div className="flex flex-col gap-2">
                        <div className="flex flex-wrap items-center gap-3">
                            <h2 className="text-2xl font-semibold tracking-tight" id="version-content-title">
                                {editable ? "编辑草稿版本" : "版本内容（只读预览）"}
                            </h2>
                            <Badge variant="outline">第 {detail.version.versionNumber} 版</Badge>
                            {!isLatestVersion ? <Badge variant="secondary">历史版本</Badge> : null}
                        </div>
                        <p className="max-w-3xl text-sm leading-6 text-muted-foreground">{contentDescription}</p>
                        {detail.version.description ? (
                            <p className="max-w-3xl text-sm leading-6 whitespace-pre-wrap text-muted-foreground">
                                版本说明：{detail.version.description}
                            </p>
                        ) : null}
                    </div>
                    <div className="flex w-full min-w-0 flex-col gap-4 sm:ms-auto sm:w-[34rem] sm:max-w-full sm:items-end">
                        <CourseVersionSwitcher
                            courseId={detail.course.id}
                            currentVersionId={detail.version.id}
                            versions={versions}
                        />
                        {latestVersion?.status === "draft" ? (
                            <Link
                                className={cn(buttonVariants({ variant: "outline", className: "min-h-11" }))}
                                href={editable ? versionHref : `${versionHref}/edit`}>
                                {editable ? "预览当前草稿" : "编辑当前草稿"}
                            </Link>
                        ) : null}
                    </div>
                </div>

                {editable ? (
                    <CourseEditor detail={detail} key={detail.version.id} />
                ) : (
                    <div className="grid gap-10 xl:grid-cols-2">
                        <section aria-labelledby="readonly-lessons-title" className="min-w-0">
                            <div className="mb-4 flex items-end justify-between gap-4">
                                <div className="flex items-start gap-3">
                                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-foreground">
                                        <ClipboardList aria-hidden="true" />
                                    </span>
                                    <div className="flex flex-col gap-1">
                                        <h3 className="text-xl font-semibold" id="readonly-lessons-title">
                                            章节
                                        </h3>
                                        <p className="text-sm text-muted-foreground">
                                            只读视图，点击章节在弹窗中查看正文与检测。
                                        </p>
                                    </div>
                                </div>
                                <Badge variant="secondary">{lessons.length} 个</Badge>
                            </div>
                            {lessons.length ? (
                                <ul className="flex flex-col">
                                    {lessons.map((lesson) => (
                                        <li key={lesson.id}>
                                            <CourseItemDialog
                                                title={`预览章节：${lesson.title}`}
                                                description={`第 ${detail.version.versionNumber} 版 · 只读预览，章节正文与检测不可修改。`}
                                                trigger={
                                                    <span className="flex min-w-0 flex-wrap items-center gap-2">
                                                        <span className="text-xs text-muted-foreground tabular-nums">
                                                            {String(lesson.position).padStart(2, "0")}
                                                        </span>
                                                        <span className="font-medium">{lesson.title}</span>
                                                        <Badge variant={lesson.required ? "outline" : "secondary"}>
                                                            {lesson.required ? "必修" : "选修"}
                                                        </Badge>
                                                        {lesson.check ? (
                                                            <span className="text-xs text-muted-foreground">
                                                                {lesson.check.title} · {lesson.check.passingScore}% 通过
                                                            </span>
                                                        ) : (
                                                            <span className="text-xs text-muted-foreground">未配置检测</span>
                                                        )}
                                                    </span>
                                                }>
                                                <div className="flex flex-col gap-5">
                                                    <p className="text-xs text-muted-foreground">
                                                        开放时间：
                                                        {formatDateTime(lesson.availableFrom) ?? "不限制"}
                                                    </p>
                                                    <MarkdownContent source={lesson.contentMarkdown} />
                                                    <div className="flex flex-col gap-3 border-t pt-5">
                                                        <h3 className="text-base font-semibold">
                                                            {lesson.check?.title ?? "章节检测"}
                                                        </h3>
                                                        {lesson.check ? (
                                                            <ReadOnlyQuestions questions={lesson.check.questions} />
                                                        ) : (
                                                            <p className="text-sm text-muted-foreground">未配置检测。</p>
                                                        )}
                                                    </div>
                                                </div>
                                            </CourseItemDialog>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <Empty className="min-h-40 rounded-xl border border-dashed">
                                    <EmptyHeader>
                                        <EmptyTitle>没有章节</EmptyTitle>
                                        <EmptyDescription>此版本还没有章节内容。</EmptyDescription>
                                    </EmptyHeader>
                                </Empty>
                            )}
                        </section>

                        <section aria-labelledby="readonly-tasks-title" className="min-w-0">
                            <div className="mb-4 flex items-end justify-between gap-4">
                                <div className="flex items-start gap-3">
                                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-foreground">
                                        <NotebookPen aria-hidden="true" />
                                    </span>
                                    <div className="flex flex-col gap-1">
                                        <h3 className="text-xl font-semibold" id="readonly-tasks-title">
                                            实训任务
                                        </h3>
                                        <p className="text-sm text-muted-foreground">只读视图，点击实训在弹窗中查看配置。</p>
                                    </div>
                                </div>
                                <Badge variant="secondary">{tasks.length} 个</Badge>
                            </div>
                            {tasks.length ? (
                                <ul className="flex flex-col">
                                    {tasks.map((task) => (
                                        <li key={task.id}>
                                            <CourseItemDialog
                                                title={`预览实训：${task.title}`}
                                                description={`第 ${detail.version.versionNumber} 版 · 只读预览，实训说明与配置不可修改。`}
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
                                                <div className="flex flex-col gap-5">
                                                    <dl className="grid gap-3 text-sm sm:grid-cols-2">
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
                                                    {task.instructionsMarkdown ? (
                                                        <div className="flex flex-col gap-2 border-t pt-5">
                                                            <h3 className="text-base font-semibold">实训说明</h3>
                                                            <MarkdownContent source={task.instructionsMarkdown} />
                                                        </div>
                                                    ) : null}
                                                    <JsonBlock title="自动测试配置" value={task.testConfig} />
                                                    <JsonBlock title="评分量规" value={task.gradingRubric} />
                                                    <JsonBlock title="Notebook 模板" value={task.notebookTemplate} />
                                                </div>
                                            </CourseItemDialog>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <Empty className="min-h-40 rounded-xl border border-dashed">
                                    <EmptyHeader>
                                        <EmptyTitle>没有实训任务</EmptyTitle>
                                        <EmptyDescription>此版本还没有 Notebook 实训。</EmptyDescription>
                                    </EmptyHeader>
                                </Empty>
                            )}
                        </section>
                    </div>
                )}
            </section>
        </div>
    );
}
