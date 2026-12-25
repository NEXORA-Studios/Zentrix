"use client";

import { CellContainer } from "@zentrix/package-ui/components/nteract/cell/CellContainer";
import { CodeMirrorEditor } from "@zentrix/package-ui/components/nteract/editor/codemirror-editor";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-ui/components/empty";
import { Badge } from "@zentrix/package-ui/components/badge";
import { MarkdownContent } from "@/components/markdown-content";
import { ModeratorItemDialog } from "@/components/moderator-item-dialog";
import { OfferingStatusForm } from "@/components/course-actions";
import { formatAnswer, formatDateTime, offeringStatusLabel, questionKindLabel, stringify } from "@/lib/format";
import type { AdminVersionDetail } from "@zentrix/package-api_client/types";

function formatQuestionAnswer(value: unknown): string {
    if (Array.isArray(value)) return value.map((item) => formatAnswer(item)).join("、");
    return formatAnswer(value);
}

export function LessonReviewList({ lessons }: { lessons: AdminVersionDetail["lessons"] }) {
    if (!lessons.length) {
        return (
            <Empty className="min-h-40 rounded-xl border border-dashed">
                <EmptyHeader>
                    <EmptyTitle>没有章节</EmptyTitle>
                    <EmptyDescription>此版本还没有章节内容。</EmptyDescription>
                </EmptyHeader>
            </Empty>
        );
    }

    return (
        <ul className="flex flex-col divide-y divide-border border-y">
            {lessons.map((lesson) => (
                <li key={lesson.id}>
                    <ModeratorItemDialog
                        title={`审阅章节：${lesson.title}`}
                        description="查看章节正文、开放时间和检测答案。"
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
                                <span className="font-mono text-xs text-muted-foreground">{lesson.slug}</span>
                            </span>
                        }>
                        <div className="flex flex-col gap-6">
                            <p className="text-xs text-muted-foreground">
                                开放时间：{formatDateTime(lesson.availableFrom) ?? "不限制"}
                            </p>
                            <section aria-labelledby={`lesson-content-${lesson.id}`} className="flex flex-col gap-3">
                                <h3 className="text-base font-semibold" id={`lesson-content-${lesson.id}`}>
                                    章节正文
                                </h3>
                                {lesson.contentMarkdown ? (
                                    <MarkdownContent source={lesson.contentMarkdown} />
                                ) : (
                                    <p className="text-sm text-muted-foreground">章节没有正文内容。</p>
                                )}
                            </section>
                            <section
                                aria-labelledby={`lesson-check-${lesson.id}`}
                                className="flex flex-col gap-3 border-t pt-5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h3 className="text-base font-semibold" id={`lesson-check-${lesson.id}`}>
                                        {lesson.check?.title ?? "章节检测"}
                                    </h3>
                                    {lesson.check ? (
                                        <Badge variant="secondary">通过分数 {lesson.check.passingScore}%</Badge>
                                    ) : null}
                                </div>
                                {lesson.check?.questions.length ? (
                                    <div className="flex flex-col gap-3">
                                        {lesson.check.questions.map((question, index) => (
                                            <section className="rounded-lg border p-4" key={question.id}>
                                                <div className="flex flex-wrap items-start justify-between gap-2">
                                                    <p className="text-sm font-medium">
                                                        <span className="text-muted-foreground tabular-nums">{index + 1}.</span>{" "}
                                                        {question.promptMarkdown}
                                                    </p>
                                                    <span className="flex shrink-0 items-center gap-2">
                                                        <Badge variant="outline">{questionKindLabel(question.kind)}</Badge>
                                                        <span className="text-xs text-muted-foreground tabular-nums">
                                                            {question.points} 分
                                                        </span>
                                                    </span>
                                                </div>
                                                {question.options.length ? (
                                                    <ul className="mt-3 flex flex-col gap-1.5 text-sm">
                                                        {question.options.map((option) => {
                                                            const correct = Array.isArray(question.correctAnswer)
                                                                ? question.correctAnswer.includes(option.id)
                                                                : question.kind === "boolean"
                                                                  ? String(question.correctAnswer) === option.id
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
                                                ) : question.kind !== "python" ? (
                                                    <p className="mt-2 text-sm">
                                                        正确答案：{formatQuestionAnswer(question.correctAnswer)}
                                                    </p>
                                                ) : null}
                                                {question.kind === "python" ? (
                                                    <div className="mt-4 flex flex-col gap-2">
                                                        <p className="text-sm font-medium">自动判分用例</p>
                                                        <CellContainer cellType="output" id={`question-test-${question.id}`}>
                                                            <CodeMirrorEditor
                                                                className="min-h-0"
                                                                language="json"
                                                                readOnly
                                                                value={stringify(question.testConfig, "{}")}
                                                            />
                                                        </CellContainer>
                                                    </div>
                                                ) : null}
                                            </section>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-sm text-muted-foreground">
                                        {lesson.check ? "检测没有题目。" : "未配置检测。"}
                                    </p>
                                )}
                            </section>
                        </div>
                    </ModeratorItemDialog>
                </li>
            ))}
        </ul>
    );
}

export function TaskReviewList({ tasks }: { tasks: AdminVersionDetail["tasks"] }) {
    if (!tasks.length) {
        return (
            <Empty className="min-h-40 rounded-xl border border-dashed">
                <EmptyHeader>
                    <EmptyTitle>没有实训任务</EmptyTitle>
                    <EmptyDescription>此版本还没有 Notebook 实训。</EmptyDescription>
                </EmptyHeader>
            </Empty>
        );
    }

    return (
        <ul className="flex flex-col divide-y divide-border border-y">
            {tasks.map((task) => (
                <li key={task.id}>
                    <ModeratorItemDialog
                        title={`审阅实训：${task.title}`}
                        description="检查任务时间、Notebook 模板、自动测试与评分量规。"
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
                                    <dt className="text-muted-foreground">实训标识</dt>
                                    <dd className="font-mono">{task.slug}</dd>
                                </div>
                                <div className="flex flex-col gap-1">
                                    <dt className="text-muted-foreground">运行环境</dt>
                                    <dd className="font-mono">{task.environmentKey ?? "未设置"}</dd>
                                </div>
                                <div className="flex flex-col gap-1">
                                    <dt className="text-muted-foreground">开放时间</dt>
                                    <dd>{formatDateTime(task.availableFrom) ?? "不限制"}</dd>
                                </div>
                                <div className="flex flex-col gap-1">
                                    <dt className="text-muted-foreground">截止时间</dt>
                                    <dd>{formatDateTime(task.dueAt) ?? "不限制"}</dd>
                                </div>
                            </dl>
                            <section aria-labelledby={`task-notebook-${task.id}`} className="flex flex-col gap-2">
                                <h3 className="text-sm font-semibold" id={`task-notebook-${task.id}`}>
                                    Notebook 模板
                                </h3>
                                <CellContainer cellType="output" id={`task-template-${task.id}`}>
                                    <CodeMirrorEditor
                                        className="min-h-0"
                                        language="json"
                                        readOnly
                                        value={stringify(task.notebookTemplate, "{}")}
                                    />
                                </CellContainer>
                            </section>
                            <section aria-labelledby={`task-tests-${task.id}`} className="flex flex-col gap-2">
                                <h3 className="text-sm font-semibold" id={`task-tests-${task.id}`}>
                                    自动测试配置
                                </h3>
                                <CellContainer cellType="output" id={`task-tests-${task.id}`}>
                                    <CodeMirrorEditor
                                        className="min-h-0"
                                        language="json"
                                        readOnly
                                        value={stringify(task.testConfig, "{}")}
                                    />
                                </CellContainer>
                            </section>
                            <section aria-labelledby={`task-rubric-${task.id}`} className="flex flex-col gap-2">
                                <h3 className="text-sm font-semibold" id={`task-rubric-${task.id}`}>
                                    评分量规
                                </h3>
                                <CellContainer cellType="output" id={`task-rubric-${task.id}`}>
                                    <CodeMirrorEditor
                                        className="min-h-0"
                                        language="json"
                                        readOnly
                                        value={stringify(task.gradingRubric, "{}")}
                                    />
                                </CellContainer>
                            </section>
                        </div>
                    </ModeratorItemDialog>
                </li>
            ))}
        </ul>
    );
}

export function OfferingStatusList({ offerings }: { offerings: AdminVersionDetail["offerings"] }) {
    if (!offerings.length) return <p className="text-sm text-muted-foreground">此版本还没有被任何班级使用。</p>;
    return (
        <ul className="flex flex-col divide-y divide-border border-y">
            {offerings.map((offering) => {
                const status = offeringStatusLabel(offering.status);
                return (
                    <li key={offering.id}>
                        <ModeratorItemDialog
                            title={`管理班级安排：${offering.name}`}
                            description="紧急禁用会停止此安排的学习访问与自动测试。"
                            trigger={
                                <span className="flex min-w-0 flex-wrap items-center gap-2">
                                    <span className="font-medium">{offering.name}</span>
                                    <span className="text-sm text-muted-foreground">
                                        {offering.className} · {offering.timezone}
                                    </span>
                                    <Badge variant={status.tone}>{status.label}</Badge>
                                </span>
                            }>
                            <OfferingStatusForm offeringId={offering.id} status={offering.status} />
                        </ModeratorItemDialog>
                    </li>
                );
            })}
        </ul>
    );
}
