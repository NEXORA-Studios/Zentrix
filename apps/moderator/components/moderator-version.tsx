import Link from "next/link";
import { ArrowLeft, ChevronDown, ClipboardList, History, Info, NotebookPen, Server } from "lucide-react";

import type { AdminVersionDetail } from "@zentrix/api-client/types";
import { Alert, AlertDescription } from "@zentrix/ui/components/alert";
import { Badge } from "@zentrix/ui/components/badge";
import { buttonVariants } from "@zentrix/ui/components/button";
import { CodeBlock, CodeBlockContent } from "@zentrix/ui/components/code-block";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@zentrix/ui/components/collapsible";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/ui/components/empty";
import { Separator } from "@zentrix/ui/components/separator";
import { cn } from "@zentrix/ui/lib/utils";
import { CourseStatusForm, OfferingStatusForm, ReviewCourseForm } from "@/components/course-actions";
import { MarkdownContent } from "@/components/markdown-content";
import {
    auditResultLabel,
    formatAnswer,
    formatDateTime,
    offeringStatusLabel,
    questionKindLabel,
    stringify,
    versionStatusLabel,
} from "@/lib/format";

function formatQuestionAnswer(value: unknown): string {
    if (Array.isArray(value)) return value.map((item) => formatAnswer(item)).join("、");
    return formatAnswer(value);
}

export function ModeratorVersion({ detail }: { detail: AdminVersionDetail }) {
    const status = versionStatusLabel(detail.version.status);
    const lessons = [...detail.lessons].sort((left, right) => left.position - right.position);
    const tasks = [...detail.tasks].sort((left, right) => left.position - right.position);

    return (
        <div className="flex w-full flex-col gap-8 px-5 py-8 md:gap-10 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <Link className={cn(buttonVariants({ variant: "ghost", className: "min-h-11 w-fit px-2" }))} href="/portal/courses">
                <ArrowLeft aria-hidden="true" data-icon="inline-start" />
                返回课程审核
            </Link>

            <header className="flex flex-col gap-3 border-b pb-7">
                <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    <span>{detail.course.title}</span>
                    <span aria-hidden="true">·</span>
                    <span>负责人 {detail.version.ownerName}</span>
                </p>
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{detail.version.title}</h1>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Badge variant="secondary">v{detail.version.versionNumber}</Badge>
                        <Badge variant={status.tone}>{status.label}</Badge>
                    </div>
                </div>
                {detail.version.description ? (
                    <p className="max-w-3xl text-sm leading-7 whitespace-pre-wrap text-muted-foreground">
                        {detail.version.description}
                    </p>
                ) : null}
                <p className="text-xs text-muted-foreground">
                    创建于 {formatDateTime(detail.version.createdAt) ?? "—"}
                    {detail.version.publishedAt ? ` · 发布于 ${formatDateTime(detail.version.publishedAt)}` : ""}
                </p>
            </header>

            <div className="grid gap-10 xl:grid-cols-[minmax(0,1.15fr)_minmax(21rem,0.85fr)] xl:gap-12">
                <div className="flex min-w-0 flex-col gap-10">
                    <section aria-labelledby="lessons-title" className="min-w-0">
                        <div className="mb-4 flex items-end justify-between gap-3">
                            <div className="flex items-start gap-3">
                                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-foreground">
                                    <ClipboardList aria-hidden="true" />
                                </span>
                                <div className="flex flex-col gap-1">
                                    <h2 className="text-xl font-semibold" id="lessons-title">
                                        章节内容
                                    </h2>
                                    <p className="text-sm text-muted-foreground">展开可审阅正文与章节检测答案。</p>
                                </div>
                            </div>
                            <Badge variant="secondary">{lessons.length} 个</Badge>
                        </div>
                        {lessons.length ? (
                            <ul className="flex flex-col">
                                {lessons.map((lesson) => (
                                    <li key={lesson.id}>
                                        <Collapsible>
                                            <CollapsibleTrigger className="flex min-h-12 w-full items-center justify-between gap-3 border-y py-3 text-start transition-colors hover:bg-muted/50 [&[data-panel-open]>svg]:rotate-180">
                                                <span className="flex min-w-0 flex-wrap items-center gap-2">
                                                    <span className="text-xs text-muted-foreground tabular-nums">
                                                        {String(lesson.position).padStart(2, "0")}
                                                    </span>
                                                    <span className="font-medium">{lesson.title}</span>
                                                    <Badge variant={lesson.required ? "outline" : "secondary"}>
                                                        {lesson.required ? "必修" : "选修"}
                                                    </Badge>
                                                    <span className="font-mono text-xs text-muted-foreground">
                                                        {lesson.slug}
                                                    </span>
                                                </span>
                                                <ChevronDown
                                                    aria-hidden="true"
                                                    className="shrink-0 text-muted-foreground transition-transform"
                                                />
                                            </CollapsibleTrigger>
                                            <CollapsibleContent>
                                                <div className="flex flex-col gap-6 py-5">
                                                    <p className="text-xs text-muted-foreground">
                                                        开放时间：{formatDateTime(lesson.availableFrom) ?? "不限制"}
                                                    </p>
                                                    {lesson.contentMarkdown ? (
                                                        <MarkdownContent source={lesson.contentMarkdown} />
                                                    ) : (
                                                        <p className="text-sm text-muted-foreground">章节没有正文内容。</p>
                                                    )}
                                                    <div className="flex flex-col gap-3 border-t pt-5">
                                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                                            <h3 className="text-base font-semibold">
                                                                {lesson.check?.title ?? "章节检测"}
                                                            </h3>
                                                            {lesson.check ? (
                                                                <Badge variant="secondary">
                                                                    通过分数 {lesson.check.passingScore}%
                                                                </Badge>
                                                            ) : null}
                                                        </div>
                                                        {lesson.check?.questions.length ? (
                                                            <div className="flex flex-col gap-3">
                                                                {lesson.check.questions.map((question, index) => (
                                                                    <div className="rounded-lg border p-4" key={question.id}>
                                                                        <div className="flex flex-wrap items-start justify-between gap-2">
                                                                            <p className="text-sm font-medium">
                                                                                <span className="text-muted-foreground tabular-nums">
                                                                                    {index + 1}.
                                                                                </span>{" "}
                                                                                {question.promptMarkdown}
                                                                            </p>
                                                                            <span className="flex shrink-0 items-center gap-2">
                                                                                <Badge variant="outline">
                                                                                    {questionKindLabel(question.kind)}
                                                                                </Badge>
                                                                                <span className="text-xs text-muted-foreground tabular-nums">
                                                                                    {question.points} 分
                                                                                </span>
                                                                            </span>
                                                                        </div>
                                                                        <ul className="mt-3 flex flex-col gap-1.5 text-sm">
                                                                            {question.options.map((option) => {
                                                                                const correct = Array.isArray(
                                                                                    question.correctAnswer
                                                                                )
                                                                                    ? question.correctAnswer.includes(option.id)
                                                                                    : question.correctAnswer === option.id;
                                                                                return (
                                                                                    <li
                                                                                        className="flex items-center justify-between gap-2"
                                                                                        key={option.id}>
                                                                                        <span>
                                                                                            <span className="font-mono text-xs text-muted-foreground">
                                                                                                {option.id}
                                                                                            </span>{" "}
                                                                                            {option.label}
                                                                                        </span>
                                                                                        {correct ? <Badge>答案</Badge> : null}
                                                                                    </li>
                                                                                );
                                                                            })}
                                                                        </ul>
                                                                        {question.kind !== "python" &&
                                                                        !question.options.length ? (
                                                                            <p className="mt-2 text-xs text-muted-foreground">
                                                                                正确答案：
                                                                                {formatQuestionAnswer(question.correctAnswer)}
                                                                            </p>
                                                                        ) : null}
                                                                        {question.kind === "python" ? (
                                                                            <div className="mt-3 flex flex-col gap-2">
                                                                                <p className="text-xs font-medium">
                                                                                    自动判分配置（仅管理员可见）
                                                                                </p>
                                                                                <CodeBlock size="sm">
                                                                                    <CodeBlockContent wrap>
                                                                                        {stringify(question.testConfig, "{}")}
                                                                                    </CodeBlockContent>
                                                                                </CodeBlock>
                                                                            </div>
                                                                        ) : null}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        ) : (
                                                            <p className="text-sm text-muted-foreground">
                                                                {lesson.check ? "检测没有题目。" : "未配置检测。"}
                                                            </p>
                                                        )}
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
                                    <EmptyTitle>没有章节</EmptyTitle>
                                    <EmptyDescription>此版本还没有章节内容。</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}
                    </section>

                    <section aria-labelledby="tasks-title" className="min-w-0">
                        <div className="mb-4 flex items-end justify-between gap-3">
                            <div className="flex items-start gap-3">
                                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-foreground">
                                    <NotebookPen aria-hidden="true" />
                                </span>
                                <div className="flex flex-col gap-1">
                                    <h2 className="text-xl font-semibold" id="tasks-title">
                                        实训任务
                                    </h2>
                                    <p className="text-sm text-muted-foreground">检查自动测试配置与评分量规。</p>
                                </div>
                            </div>
                            <Badge variant="secondary">{tasks.length} 个</Badge>
                        </div>
                        {tasks.length ? (
                            <ul className="flex flex-col">
                                {tasks.map((task) => (
                                    <li key={task.id}>
                                        <Collapsible>
                                            <CollapsibleTrigger className="flex min-h-12 w-full items-center justify-between gap-3 border-y py-3 text-start transition-colors hover:bg-muted/50 [&[data-panel-open]>svg]:rotate-180">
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
                                                <ChevronDown
                                                    aria-hidden="true"
                                                    className="shrink-0 text-muted-foreground transition-transform"
                                                />
                                            </CollapsibleTrigger>
                                            <CollapsibleContent>
                                                <div className="flex flex-col gap-4 py-5">
                                                    <p className="text-xs text-muted-foreground">
                                                        标识 <span className="font-mono">{task.slug}</span>
                                                    </p>
                                                    <div className="flex flex-col gap-2">
                                                        <p className="text-sm font-medium">自动测试配置</p>
                                                        <CodeBlock size="sm">
                                                            <CodeBlockContent wrap>
                                                                {stringify(task.testConfig, "{}")}
                                                            </CodeBlockContent>
                                                        </CodeBlock>
                                                    </div>
                                                    <div className="flex flex-col gap-2">
                                                        <p className="text-sm font-medium">评分量规</p>
                                                        <CodeBlock size="sm">
                                                            <CodeBlockContent wrap>
                                                                {stringify(task.gradingRubric, "{}")}
                                                            </CodeBlockContent>
                                                        </CodeBlock>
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
                                    <EmptyTitle>没有实训任务</EmptyTitle>
                                    <EmptyDescription>此版本还没有 Notebook 实训。</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}
                    </section>
                </div>

                <div className="flex min-w-0 flex-col gap-8">
                    <section aria-labelledby="review-title" className="flex flex-col gap-4">
                        <div className="flex flex-col gap-1">
                            <h2 className="text-lg font-semibold" id="review-title">
                                待审核
                            </h2>
                            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                                <Info aria-hidden="true" className="size-4" />
                                查看草稿和提交会记录管理员审计事件。
                            </p>
                        </div>
                        {detail.version.status === "in_review" ? (
                            <ReviewCourseForm versionId={detail.version.id} />
                        ) : (
                            <Alert>
                                <AlertDescription>此版本当前状态为「{status.label}」，没有待处理的审核动作。</AlertDescription>
                            </Alert>
                        )}
                    </section>

                    <section aria-labelledby="events-title" className="flex flex-col gap-3 border-t pt-7">
                        <div className="flex items-center gap-2">
                            <History aria-hidden="true" className="size-4 text-muted-foreground" />
                            <h2 className="text-lg font-semibold" id="events-title">
                                审核历史
                            </h2>
                        </div>
                        {detail.events.length ? (
                            <ol className="flex flex-col divide-y divide-border border-y">
                                {detail.events.map((event) => {
                                    const result = auditResultLabel(event.result);
                                    return (
                                        <li className="flex flex-col gap-1 py-3" key={event.id}>
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className="font-mono text-xs">{event.action}</span>
                                                <Badge variant={result.tone}>{result.label}</Badge>
                                            </div>
                                            <p className="text-sm text-muted-foreground">
                                                {event.actorName ?? "系统"} · {formatDateTime(event.createdAt) ?? "—"}
                                            </p>
                                            {event.reason ? <p className="text-sm leading-6">{event.reason}</p> : null}
                                        </li>
                                    );
                                })}
                            </ol>
                        ) : (
                            <Empty className="min-h-32 rounded-lg border border-dashed">
                                <EmptyHeader>
                                    <EmptyTitle>还没有审核记录</EmptyTitle>
                                    <EmptyDescription>提交或审核动作会记录在这里。</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}
                    </section>

                    <section aria-labelledby="offerings-title" className="flex flex-col gap-3 border-t pt-7">
                        <div className="flex items-center gap-2">
                            <Server aria-hidden="true" className="size-4 text-muted-foreground" />
                            <h2 className="text-lg font-semibold" id="offerings-title">
                                班级安排
                            </h2>
                        </div>
                        <p className="text-sm text-muted-foreground">班级已使用该版本；新版本不会改变现有安排。</p>
                        {detail.offerings.length ? (
                            <ul className="flex flex-col gap-3">
                                {detail.offerings.map((offering) => (
                                    <li className="rounded-lg border p-3" key={offering.id}>
                                        <Collapsible>
                                            <CollapsibleTrigger className="flex min-h-11 w-full items-center justify-between gap-2 text-start [&[data-panel-open]>svg]:rotate-180">
                                                <span className="flex min-w-0 flex-col gap-0.5">
                                                    <span className="truncate text-sm font-medium">{offering.name}</span>
                                                    <span className="text-xs text-muted-foreground">
                                                        {offering.className} · {offering.timezone}
                                                    </span>
                                                </span>
                                                <span className="flex shrink-0 items-center gap-2">
                                                    <Badge variant={offeringStatusLabel(offering.status).tone}>
                                                        {offeringStatusLabel(offering.status).label}
                                                    </Badge>
                                                    <ChevronDown
                                                        aria-hidden="true"
                                                        className="size-4 text-muted-foreground transition-transform"
                                                    />
                                                </span>
                                            </CollapsibleTrigger>
                                            <CollapsibleContent keepMounted>
                                                <div className="pt-4">
                                                    <OfferingStatusForm offeringId={offering.id} status={offering.status} />
                                                </div>
                                            </CollapsibleContent>
                                        </Collapsible>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="text-sm text-muted-foreground">此版本还没有被任何班级使用。</p>
                        )}
                    </section>

                    <Separator />

                    <section aria-labelledby="course-status-title" className="flex flex-col gap-3">
                        <div className="flex flex-col gap-1">
                            <h2 className="text-lg font-semibold" id="course-status-title">
                                课程级状态
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                下架会停止所有班级对新内容的访问，操作不可自动回滚。
                            </p>
                        </div>
                        <CourseStatusForm courseId={detail.course.id} status={detail.course.status} />
                    </section>
                </div>
            </div>
        </div>
    );
}
