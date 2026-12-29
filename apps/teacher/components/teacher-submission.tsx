import Link from "@/components/teacher-link";
import { ArrowLeft, Clock3, Cpu, MessageSquareText, ServerCrash } from "lucide-react";

import type { TeacherSubmissionDetail } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { buttonVariants } from "@zentrix/package-shadcn_ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/package-shadcn_ui/components/card";
import { CellContainer } from "@zentrix/package-nteract/components/cell/CellContainer";
import { CodeMirrorEditor } from "@zentrix/package-nteract/components/editor/codemirror-editor";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";
import { Separator } from "@zentrix/package-shadcn_ui/components/separator";
import { cn } from "@zentrix/package-shadcn_ui/lib/utils";
import { GradeSubmissionForm } from "@/components/grading-form";
import { MarkdownContent } from "@/components/markdown-content";
import { decisionLabel, formatDateTime, submissionStatusLabel, testStatusLabel } from "@/lib/format";

export function TeacherSubmission({ detail, readOnly }: { detail: TeacherSubmissionDetail; readOnly: boolean }) {
    const status = submissionStatusLabel(detail.status);
    const latestTest = detail.testRuns[0];
    const test = latestTest ? testStatusLabel(latestTest.status) : null;
    const existingGrade = detail.grades[0];
    const canGrade = detail.status === "completed" && latestTest?.score !== null && latestTest?.score !== undefined;
    const codeCount = detail.cells.filter((cell) => cell.cellType === "code").length;
    const markdownCount = detail.cells.length - codeCount;

    return (
        <div className="flex w-full flex-col gap-8 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <Link className={cn(buttonVariants({ variant: "ghost", className: "min-h-11 w-fit px-2" }))} href="/portal/grading">
                <ArrowLeft aria-hidden="true" data-icon="inline-start" />
                返回待批改
            </Link>

            <header className="flex flex-col gap-4 border-b pb-7">
                <p className="text-sm text-muted-foreground">{detail.offeringName}</p>
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex min-w-0 flex-col gap-2">
                        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{detail.task.title}</h1>
                        <p className="text-sm font-medium">学员：{detail.studentName}</p>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
                            <span className="flex items-center gap-1.5">
                                <Clock3 aria-hidden="true" className="size-4" />
                                提交于 {formatDateTime(detail.createdAt, detail.timezone) ?? "—"}
                            </span>
                            <span className="flex items-center gap-1.5">
                                <Cpu aria-hidden="true" className="size-4" />
                                <span className="font-mono text-xs">{detail.environmentKey}</span>
                            </span>
                        </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Badge variant={status.tone}>{status.label}</Badge>
                        {test ? <Badge variant={test.tone}>{test.label}</Badge> : null}
                    </div>
                </div>
            </header>

            <div className="grid gap-10 xl:grid-cols-[minmax(0,1.1fr)_minmax(21rem,0.9fr)] xl:gap-12">
                <div className="flex min-w-0 flex-col gap-10">
                    <section aria-labelledby="instructions-title" className="flex min-w-0 flex-col gap-3">
                        <h2 className="text-lg font-semibold" id="instructions-title">
                            实训说明
                        </h2>
                        {detail.task.instructionsMarkdown ? (
                            <MarkdownContent source={detail.task.instructionsMarkdown} />
                        ) : (
                            <p className="text-sm text-muted-foreground">教师未填写实训说明。</p>
                        )}
                    </section>

                    <section aria-labelledby="snapshot-title" className="flex min-w-0 flex-col gap-4 border-t pt-7">
                        <div className="flex flex-wrap items-end justify-between gap-3">
                            <div className="flex flex-col gap-1">
                                <h2 className="text-lg font-semibold" id="snapshot-title">
                                    提交快照
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                    按提交时的 Notebook 呈现，共 {detail.cells.length} 个单元。
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                <Badge variant="secondary">{codeCount} 个代码单元</Badge>
                                <Badge variant="outline">{markdownCount} 个文本单元</Badge>
                            </div>
                        </div>
                        {detail.cells.length ? (
                            <div className="flex flex-col gap-4">
                                {detail.cells.map((cell, index) => {
                                    const codeIndex = detail.cells
                                        .slice(0, index + 1)
                                        .filter((item) => item.cellType === "code").length;
                                    const markdownIndex = detail.cells
                                        .slice(0, index + 1)
                                        .filter((item) => item.cellType === "markdown").length;
                                    return (
                                        <Card className="gap-0 py-0" key={cell.id}>
                                            <CardHeader className="border-b py-3">
                                                <CardTitle className="font-mono text-sm">
                                                    {cell.cellType === "code"
                                                        ? `Python ${codeIndex}`
                                                        : `Markdown ${markdownIndex}`}
                                                </CardTitle>
                                                <CardDescription className="sr-only">
                                                    {cell.cellType === "code" ? "代码单元" : "文本单元"}
                                                </CardDescription>
                                            </CardHeader>
                                            <CardContent className="py-1">
                                                {cell.cellType === "code" ? (
                                                    <CellContainer cellType="code" id={cell.id}>
                                                        <CodeMirrorEditor
                                                            className="min-h-0"
                                                            language="python"
                                                            readOnly
                                                            value={cell.source || "# 空白代码单元"}
                                                        />
                                                    </CellContainer>
                                                ) : (
                                                    <div className="px-4 py-3">
                                                        {cell.source.trim() ? (
                                                            <MarkdownContent source={cell.source} />
                                                        ) : (
                                                            <p className="text-sm text-muted-foreground">空白文本单元</p>
                                                        )}
                                                    </div>
                                                )}
                                            </CardContent>
                                        </Card>
                                    );
                                })}
                            </div>
                        ) : (
                            <Empty className="min-h-40 rounded-lg border border-dashed">
                                <EmptyHeader>
                                    <EmptyTitle>没有可显示的单元</EmptyTitle>
                                    <EmptyDescription>提交快照中没有 Notebook 内容。</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}
                    </section>

                    <section aria-labelledby="tests-title" className="flex min-w-0 flex-col gap-4 border-t pt-7">
                        <div className="flex flex-col gap-1">
                            <h2 className="text-lg font-semibold" id="tests-title">
                                自动测试
                            </h2>
                            <p className="text-sm text-muted-foreground">最近一次测试运行的结果与公开反馈。</p>
                        </div>
                        {detail.testRuns.length ? (
                            <div className="flex flex-col divide-y divide-border border-y">
                                {detail.testRuns.map((run) => {
                                    const runStatus = testStatusLabel(run.status);
                                    return (
                                        <div className="flex flex-col gap-3 py-4" key={run.id}>
                                            <div className="flex flex-wrap items-center justify-between gap-3">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <Badge variant={runStatus.tone}>{runStatus.label}</Badge>
                                                    <span className="text-sm text-muted-foreground">
                                                        测试得分：{run.score === null ? "—" : `${run.score}%`}
                                                    </span>
                                                </div>
                                                <time className="text-xs text-muted-foreground" dateTime={run.createdAt}>
                                                    {formatDateTime(run.createdAt, detail.timezone) ?? "—"}
                                                </time>
                                            </div>
                                            {run.status === "system_failure" ? (
                                                <p className="flex items-center gap-2 text-sm text-destructive">
                                                    <ServerCrash aria-hidden="true" className="size-4" />
                                                    平台故障，不计入成绩。
                                                </p>
                                            ) : null}
                                            {run.publicResult ? (
                                                <div className="flex flex-col gap-2">
                                                    <p className="text-sm font-medium">公开测试反馈</p>
                                                    <CellContainer cellType="output" id={`public-result-${run.id}`}>
                                                        <CodeMirrorEditor
                                                            className="min-h-0"
                                                            language="json"
                                                            readOnly
                                                            value={JSON.stringify(run.publicResult, null, 2)}
                                                        />
                                                    </CellContainer>
                                                </div>
                                            ) : null}
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <Empty className="min-h-36 rounded-lg border border-dashed">
                                <EmptyHeader>
                                    <EmptyTitle>暂无测试运行</EmptyTitle>
                                    <EmptyDescription>自动测试完成后会显示得分与公开反馈。</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}
                    </section>
                </div>

                <div className="flex min-w-0 flex-col gap-8">
                    <section aria-labelledby="grade-title" className="flex flex-col gap-4">
                        <div className="flex flex-col gap-1">
                            <h2 className="text-lg font-semibold" id="grade-title">
                                提交详情
                            </h2>
                            <p className="text-sm text-muted-foreground">按评分量规打分，并给出最终审核结论。</p>
                        </div>
                        {readOnly ? (
                            <p className="text-sm text-muted-foreground" role="status">
                                暂不能评分。
                            </p>
                        ) : canGrade ? (
                            <GradeSubmissionForm
                                autoScore={latestTest?.score ?? null}
                                autoWeight={detail.task.autoTestWeight}
                                hasExistingGrade={Boolean(existingGrade)}
                                manualWeight={detail.task.manualWeight}
                                passingScore={detail.task.passingScore}
                                rubric={detail.task.gradingRubric}
                                submissionId={detail.submissionId}
                            />
                        ) : (
                            <div className="flex flex-col gap-1 border-t pt-4">
                                <h2 className="text-sm font-medium">暂不能评分</h2>
                                <p className="text-sm text-muted-foreground">
                                    {detail.status === "system_failure"
                                        ? "此提交因平台故障未能完成自动测试，不计入成绩。"
                                        : "自动测试尚未产出分数，或提交仍在处理中。请等待测试完成后再评分。"}
                                </p>
                            </div>
                        )}
                    </section>

                    <Separator />

                    <section aria-labelledby="history-title" className="flex flex-col gap-4">
                        <div className="flex items-center gap-2">
                            <MessageSquareText aria-hidden="true" className="text-muted-foreground" />
                            <h2 className="text-lg font-semibold" id="history-title">
                                反馈历史
                            </h2>
                        </div>
                        {detail.grades.length ? (
                            <ul className="flex flex-col divide-y divide-border border-y">
                                {detail.grades.map((grade) => {
                                    const decision = decisionLabel(grade.decision);
                                    return (
                                        <li className="flex flex-col gap-2 py-4" key={grade.id}>
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex items-center gap-2">
                                                    <Badge variant={decision.tone}>{decision.label}</Badge>
                                                    <span className="text-sm font-semibold tabular-nums">{grade.score}%</span>
                                                </div>
                                                <time className="text-xs text-muted-foreground" dateTime={grade.createdAt}>
                                                    {formatDateTime(grade.createdAt, detail.timezone) ?? "—"}
                                                </time>
                                            </div>
                                            {grade.feedback ? (
                                                <p className="text-sm leading-6 whitespace-pre-wrap">{grade.feedback}</p>
                                            ) : (
                                                <p className="text-sm text-muted-foreground">未填写评语。</p>
                                            )}
                                            {grade.reason ? (
                                                <p className="text-xs text-muted-foreground">原因：{grade.reason}</p>
                                            ) : null}
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : (
                            <Empty className="min-h-36 rounded-lg border border-dashed">
                                <EmptyHeader>
                                    <EmptyTitle>还没有反馈</EmptyTitle>
                                    <EmptyDescription>保存评分后，反馈会记录在这里。</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}
                    </section>
                </div>
            </div>
        </div>
    );
}
