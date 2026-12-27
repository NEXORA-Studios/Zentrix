"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import type { AdminVersionDetail } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { buttonVariants } from "@zentrix/package-shadcn_ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@zentrix/package-shadcn_ui/components/tabs";
import { cn } from "@zentrix/package-shadcn_ui/lib/utils";

import { MarkdownContent } from "@/components/markdown-content";
import { JsonCell } from "@/components/notebook-preview";
import { formatAnswer, formatDateTime, questionKindLabel } from "@/lib/format";

function formatQuestionAnswer(value: unknown): string {
    if (Array.isArray(value)) return value.map((item) => formatAnswer(item)).join("、");
    return formatAnswer(value);
}

export function ModeratorLessonDetail({
    detail,
    lesson,
}: {
    detail: AdminVersionDetail;
    lesson: AdminVersionDetail["lessons"][number];
}) {
    const check = lesson.check;
    const questionCount = check?.questions.length ?? 0;

    return (
        <div className="flex w-full flex-col gap-8 px-5 py-8 md:gap-10 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <Link
                className={cn(buttonVariants({ variant: "ghost", className: "min-h-11 w-fit px-2" }))}
                href={`/portal/courses/${detail.version.id}`}>
                <ArrowLeft aria-hidden="true" data-icon="inline-start" />
                返回版本审核
            </Link>

            <header className="flex flex-col gap-3 border-b pb-7">
                <p className="text-sm text-muted-foreground">
                    {detail.course.title} · 第 {detail.version.versionNumber} 版 · 负责人 {detail.version.ownerName}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{lesson.title}</h1>
                    <Badge variant={lesson.required ? "outline" : "secondary"}>{lesson.required ? "必修" : "选修"}</Badge>
                    <Badge variant={check ? "secondary" : "outline"}>
                        {check ? `${questionCount} 道检测题` : "未配置检测"}
                    </Badge>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    <span className="font-mono">{lesson.slug}</span>
                    <span>开放时间：{formatDateTime(lesson.availableFrom) ?? "不限制"}</span>
                </div>
            </header>

            <Tabs className="min-w-0 gap-6" defaultValue="content">
                <TabsList aria-label="章节审阅分区" className="min-h-11 w-full max-w-full flex-wrap" variant="line">
                    <TabsTrigger className="min-h-11 px-4" value="content">
                        正文
                    </TabsTrigger>
                    <TabsTrigger className="min-h-11 px-4" value="check">
                        检测{questionCount ? `（${questionCount}）` : ""}
                    </TabsTrigger>
                </TabsList>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="content">
                    {lesson.contentMarkdown ? (
                        <section aria-label="章节正文" className="rounded-xl border px-5 py-6 sm:px-6 sm:py-7">
                            <MarkdownContent source={lesson.contentMarkdown} />
                        </section>
                    ) : (
                        <Empty className="min-h-40 rounded-xl border border-dashed">
                            <EmptyHeader>
                                <EmptyTitle>章节没有正文</EmptyTitle>
                                <EmptyDescription>此章节还没有 Markdown 内容。</EmptyDescription>
                            </EmptyHeader>
                        </Empty>
                    )}
                </TabsContent>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="check">
                    {!check ? (
                        <Empty className="min-h-40 rounded-xl border border-dashed">
                            <EmptyHeader>
                                <EmptyTitle>未配置章节检测</EmptyTitle>
                                <EmptyDescription>此章节不会在学员完成后触发检测。</EmptyDescription>
                            </EmptyHeader>
                        </Empty>
                    ) : (
                        <div className="flex flex-col gap-5">
                            <div className="flex flex-wrap items-end justify-between gap-3">
                                <div className="flex flex-col gap-1">
                                    <h2 className="text-xl font-semibold">{check.title || "章节检测"}</h2>
                                    <p className="text-sm text-muted-foreground">
                                        通过分数 {check.passingScore}% · 共 {questionCount} 题
                                    </p>
                                </div>
                            </div>

                            {questionCount ? (
                                <div className="flex flex-col gap-4">
                                    {check.questions.map((question, index) => (
                                        <section className="flex flex-col gap-4 rounded-xl border p-5 sm:p-6" key={question.id}>
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <p className="text-sm text-muted-foreground tabular-nums">第 {index + 1} 题</p>
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <Badge variant="outline">{questionKindLabel(question.kind)}</Badge>
                                                    <span className="text-xs text-muted-foreground tabular-nums">
                                                        {question.points} 分
                                                    </span>
                                                </div>
                                            </div>

                                            {question.promptMarkdown ? (
                                                <MarkdownContent source={question.promptMarkdown} />
                                            ) : (
                                                <p className="text-sm text-muted-foreground">未填写题干。</p>
                                            )}

                                            {question.options.length ? (
                                                <ul className="flex flex-col gap-2">
                                                    {question.options.map((option) => {
                                                        const correct = Array.isArray(question.correctAnswer)
                                                            ? question.correctAnswer.includes(option.id)
                                                            : question.kind === "boolean"
                                                              ? String(question.correctAnswer) === option.id
                                                              : question.correctAnswer === option.id;
                                                        return (
                                                            <li
                                                                className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm"
                                                                key={option.id}>
                                                                <span>
                                                                    <span className="font-mono text-xs text-muted-foreground">
                                                                        {option.id}
                                                                    </span>{" "}
                                                                    {option.label}
                                                                </span>
                                                                {correct ? <Badge>正确答案</Badge> : null}
                                                            </li>
                                                        );
                                                    })}
                                                </ul>
                                            ) : question.kind !== "python" ? (
                                                <p className="text-sm">
                                                    <span className="text-muted-foreground">正确答案：</span>
                                                    {formatQuestionAnswer(question.correctAnswer)}
                                                </p>
                                            ) : null}

                                            {question.kind === "python" ? (
                                                <div className="flex flex-col gap-2">
                                                    <p className="text-sm font-medium">自动判分用例</p>
                                                    <JsonCell id={`question-test-${question.id}`} value={question.testConfig} />
                                                </div>
                                            ) : null}
                                        </section>
                                    ))}
                                </div>
                            ) : (
                                <Empty className="min-h-36 rounded-xl border border-dashed">
                                    <EmptyHeader>
                                        <EmptyTitle>检测没有题目</EmptyTitle>
                                        <EmptyDescription>添加题目后，学员才能提交章节检测。</EmptyDescription>
                                    </EmptyHeader>
                                </Empty>
                            )}
                        </div>
                    )}
                </TabsContent>
            </Tabs>
        </div>
    );
}
