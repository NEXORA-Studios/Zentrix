"use client";

import { useActionState, useId, useMemo, useState } from "react";
import { AlertTriangle, Save, Send } from "lucide-react";

import type { TeacherLesson, TeacherTask } from "@zentrix/api-client/types";
import { ToastAlert } from "@zentrix/ui/components/toast-alert";
import { AlertDescription } from "@zentrix/ui/components/alert";
import { Badge } from "@zentrix/ui/components/badge";
import { Button } from "@zentrix/ui/components/button";
import { Checkbox } from "@zentrix/ui/components/checkbox";
import { CodeBlock, CodeBlockContent } from "@zentrix/ui/components/code-block";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@zentrix/ui/components/collapsible";
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@zentrix/ui/components/field";
import { Input } from "@zentrix/ui/components/input";
import { Spinner } from "@zentrix/ui/components/spinner";
import { Textarea } from "@zentrix/ui/components/textarea";
import {
    createCourseVersionAction,
    saveCourseAction,
    saveLessonAction,
    saveLessonCheckAction,
    saveTaskAction,
    submitCourseAction,
    type TeacherActionState,
} from "@/app/actions/courses";
import { DateTimeField } from "@/components/datetime-field";
import { MarkdownContent } from "@/components/markdown-content";
import { COURSE_EDIT_TIMEZONE, questionKindLabel, stringify } from "@/lib/format";

const SAVE_FAILED = "保存失败，请检查输入后重试。";
const SAVED = "已保存。";

function FormNotice({ state }: { state: TeacherActionState }) {
    if (state.error) {
        return (
            <ToastAlert role="alert" variant="destructive">
                <AlertTriangle aria-hidden="true" />
                <AlertDescription>{SAVE_FAILED}</AlertDescription>
            </ToastAlert>
        );
    }
    if (state.success) {
        return (
            <ToastAlert role="status">
                <AlertDescription>{SAVED}</AlertDescription>
            </ToastAlert>
        );
    }
    return null;
}

function FormActions({ pending, label, disabled }: { pending: boolean; label: string; disabled?: boolean }) {
    return (
        <div className="flex flex-wrap items-center gap-3">
            <Button className="min-h-11" disabled={pending || disabled} type="submit">
                {pending ? (
                    <Spinner aria-hidden="true" data-icon="inline-start" />
                ) : (
                    <Save aria-hidden="true" data-icon="inline-start" />
                )}
                {pending ? "正在保存…" : label}
            </Button>
        </div>
    );
}

/* ------------------------------------------------------------ 课程信息 */

export function CourseInfoForm({
    courseId,
    initial,
}: {
    courseId: string;
    initial: { title: string; slug: string; summary: string; versionTitle: string; description: string };
}) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(saveCourseAction, {});

    return (
        <form action={action}>
            <FieldGroup className="gap-5">
                <input name="courseId" type="hidden" value={courseId} />
                <div className="grid gap-5 sm:grid-cols-2">
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-title`}>课程名称</FieldLabel>
                        <Input
                            className="min-h-11"
                            defaultValue={initial.title}
                            id={`${fieldId}-title`}
                            maxLength={180}
                            name="title"
                            required
                        />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-slug`}>课程标识</FieldLabel>
                        <Input
                            autoCapitalize="none"
                            className="min-h-11 font-mono"
                            defaultValue={initial.slug}
                            id={`${fieldId}-slug`}
                            maxLength={100}
                            name="slug"
                            pattern="[a-z0-9\-]{2,100}"
                            required
                            spellCheck={false}
                        />
                    </Field>
                </div>
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-summary`}>课程简介</FieldLabel>
                    <Textarea
                        className="min-h-20"
                        defaultValue={initial.summary}
                        id={`${fieldId}-summary`}
                        maxLength={4000}
                        name="summary"
                    />
                    <FieldDescription>展示在课程列表与审核页，最多 4000 字。</FieldDescription>
                </Field>
                <div className="grid gap-5 border-t pt-5 sm:grid-cols-2">
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-version-title`}>版本名称</FieldLabel>
                        <Input
                            className="min-h-11"
                            defaultValue={initial.versionTitle}
                            id={`${fieldId}-version-title`}
                            maxLength={180}
                            name="versionTitle"
                            required
                        />
                    </Field>
                    <Field className="sm:col-span-2">
                        <FieldLabel htmlFor={`${fieldId}-version-description`}>版本说明</FieldLabel>
                        <Textarea
                            className="min-h-28"
                            defaultValue={initial.description}
                            id={`${fieldId}-version-description`}
                            maxLength={10000}
                            name="description"
                        />
                        <FieldDescription>向学员展示的版本介绍，保留换行。</FieldDescription>
                    </Field>
                </div>
                <FormNotice state={state} />
                <FormActions label="保存课程信息" pending={pending} />
            </FieldGroup>
        </form>
    );
}

/* ------------------------------------------------------------ 新版本 */

export function CreateVersionForm({ courseId, defaultTitle }: { courseId: string; defaultTitle: string }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(createCourseVersionAction, {});

    return (
        <form action={action}>
            <FieldGroup className="gap-5">
                <input name="courseId" type="hidden" value={courseId} />
                <div className="grid gap-5 sm:grid-cols-2">
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-title`}>新版本名称</FieldLabel>
                        <Input
                            className="min-h-11"
                            defaultValue={defaultTitle}
                            id={`${fieldId}-title`}
                            maxLength={180}
                            name="title"
                            required
                        />
                    </Field>
                    <Field className="sm:col-span-2">
                        <FieldLabel htmlFor={`${fieldId}-description`}>版本变更说明</FieldLabel>
                        <Textarea
                            className="min-h-24"
                            id={`${fieldId}-description`}
                            maxLength={10000}
                            name="description"
                            placeholder="说明本次修订的目标与范围。"
                        />
                        <FieldDescription>新版本会从已发布版本复制章节、检测、Notebook 模板、测试与评分量规。</FieldDescription>
                    </Field>
                </div>
                <FormNotice state={state} />
                <FormActions label="创建新版本" pending={pending} />
            </FieldGroup>
        </form>
    );
}

/* ------------------------------------------------------------ 章节 */

export function LessonForm({
    versionId,
    lesson,
    nextPosition,
}: {
    versionId: string;
    lesson?: TeacherLesson;
    nextPosition: number;
}) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(saveLessonAction, {});
    const [content, setContent] = useState(lesson?.contentMarkdown ?? "");

    return (
        <form action={action}>
            <FieldGroup className="gap-5">
                <input name="versionId" type="hidden" value={versionId} />
                <input name="lessonId" type="hidden" value={lesson?.id ?? ""} />
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    <Field className="sm:col-span-2">
                        <FieldLabel htmlFor={`${fieldId}-title`}>章节标题</FieldLabel>
                        <Input
                            className="min-h-11"
                            defaultValue={lesson?.title ?? ""}
                            id={`${fieldId}-title`}
                            maxLength={180}
                            name="title"
                            required
                        />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-slug`}>章节标识</FieldLabel>
                        <Input
                            autoCapitalize="none"
                            className="min-h-11 font-mono"
                            defaultValue={lesson?.slug ?? ""}
                            id={`${fieldId}-slug`}
                            maxLength={100}
                            name="slug"
                            pattern="[a-z0-9\-]{2,100}"
                            required
                            spellCheck={false}
                        />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-position`}>排序</FieldLabel>
                        <Input
                            className="min-h-11"
                            defaultValue={lesson?.position ?? nextPosition}
                            id={`${fieldId}-position`}
                            min={0}
                            name="position"
                            required
                            type="number"
                        />
                    </Field>
                </div>
                <Field orientation="horizontal">
                    <Checkbox defaultChecked={lesson?.required ?? true} id={`${fieldId}-required`} name="required" />
                    <FieldLabel htmlFor={`${fieldId}-required`}>必修章节（学员须按顺序完成并通过检测）</FieldLabel>
                </Field>
                <DateTimeField
                    defaultValue={lesson?.availableFrom ?? null}
                    id={`${fieldId}-available-from`}
                    label="开放时间"
                    name="availableFrom"
                    timeZone={COURSE_EDIT_TIMEZONE}
                />
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-content`}>Markdown 内容</FieldLabel>
                    <Textarea
                        className="min-h-52 font-mono text-sm"
                        id={`${fieldId}-content`}
                        maxLength={250000}
                        name="content"
                        onChange={(event) => setContent(event.target.value)}
                        required
                        value={content}
                    />
                </Field>
                <Collapsible className="rounded-lg border">
                    <CollapsibleTrigger className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-start text-sm font-medium">
                        预览学员内容
                        <Badge variant="secondary">{content.trim() ? "Markdown" : "空白"}</Badge>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                        <div className="border-t px-3 py-4">
                            {content.trim() ? (
                                <MarkdownContent source={content} />
                            ) : (
                                <p className="text-sm text-muted-foreground">还没有内容。</p>
                            )}
                        </div>
                    </CollapsibleContent>
                </Collapsible>
                <FormNotice state={state} />
                <FormActions label={lesson ? "保存章节" : "新增章节"} pending={pending} />
            </FieldGroup>
        </form>
    );
}

type StoredQuestion = NonNullable<TeacherLesson["check"]>["questions"][number];

function questionsForEditing(questions: StoredQuestion[]) {
    return questions.map((question) => ({
        kind: question.kind,
        prompt: question.promptMarkdown,
        options: question.options,
        correctAnswer: question.correctAnswer,
        points: question.points,
        ...(question.kind === "python" && question.testConfig ? { testConfig: question.testConfig } : {}),
    }));
}

export function LessonCheckForm({ versionId, lesson }: { versionId: string; lesson: TeacherLesson }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(saveLessonCheckAction, {});
    const [questions, setQuestions] = useState(() => stringify(questionsForEditing(lesson.check?.questions ?? []), "[]"));

    const parsed = useMemo(() => {
        try {
            const value: unknown = JSON.parse(questions || "[]");
            if (!Array.isArray(value)) return { valid: false, count: 0, missingTestConfig: 0 };
            const missingTestConfig = value.filter(
                (question) =>
                    Boolean(question) &&
                    typeof question === "object" &&
                    (question as { kind?: unknown }).kind === "python" &&
                    typeof (question as { testConfig?: unknown }).testConfig !== "object"
            ).length;
            return { valid: true, count: value.length, missingTestConfig };
        } catch {
            return { valid: false, count: 0, missingTestConfig: 0 };
        }
    }, [questions]);

    return (
        <form action={action}>
            <FieldGroup className="gap-5">
                <input name="versionId" type="hidden" value={versionId} />
                <input name="lessonId" type="hidden" value={lesson.id} />
                <div className="grid gap-5 sm:grid-cols-2">
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-check-title`}>检测名称</FieldLabel>
                        <Input
                            className="min-h-11"
                            defaultValue={lesson.check?.title ?? `${lesson.title} · 章节检测`}
                            id={`${fieldId}-check-title`}
                            maxLength={180}
                            name="title"
                            required
                        />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-passing-score`}>通过分数（%）</FieldLabel>
                        <Input
                            className="min-h-11"
                            defaultValue={lesson.check?.passingScore ?? 60}
                            id={`${fieldId}-passing-score`}
                            max={100}
                            min={0}
                            name="passingScore"
                            required
                            type="number"
                        />
                    </Field>
                </div>
                <Field data-invalid={!parsed.valid || parsed.count < 1 || parsed.missingTestConfig > 0 || undefined}>
                    <FieldLabel htmlFor={`${fieldId}-questions`}>题目（JSON 数组）</FieldLabel>
                    <Textarea
                        aria-invalid={!parsed.valid || parsed.count < 1 || parsed.missingTestConfig > 0 || undefined}
                        className="min-h-60 font-mono text-xs"
                        id={`${fieldId}-questions`}
                        name="questions"
                        onChange={(event) => setQuestions(event.target.value)}
                        spellCheck={false}
                        value={questions}
                    />
                    <FieldDescription>
                        {parsed.valid
                            ? parsed.count > 0
                                ? `已解析 ${parsed.count} 道题目。`
                                : "至少需要一道题目才能保存检测。"
                            : "JSON 格式不正确，无法保存。"}{" "}
                        {parsed.missingTestConfig > 0
                            ? `有 ${parsed.missingTestConfig} 道编程题缺少 testConfig，无法保存。`
                            : ""}{" "}
                        每道题包含 kind（single_choice / multiple_choice / boolean / python）、prompt、options、 correctAnswer
                        与 points。python 题还必须提供 testConfig（mode 为 io 或 pytest，并包含 tests 数组），
                        由隔离执行器判分。
                    </FieldDescription>
                </Field>
                {lesson.check?.questions.length ? (
                    <div className="flex flex-col gap-2">
                        <p className="text-sm font-medium">当前题目</p>
                        <ul className="flex flex-col divide-y divide-border border-y">
                            {lesson.check.questions.map((question, index) => (
                                <li
                                    className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                                    key={question.id}>
                                    <span className="min-w-0">
                                        <span className="text-muted-foreground tabular-nums">{index + 1}.</span>{" "}
                                        {question.promptMarkdown.slice(0, 80)}
                                    </span>
                                    <span className="flex shrink-0 items-center gap-2">
                                        <Badge variant="secondary">{questionKindLabel(question.kind)}</Badge>
                                        <span className="text-muted-foreground tabular-nums">{question.points} 分</span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                ) : null}
                <FormNotice state={state} />
                <FormActions
                    disabled={!parsed.valid || parsed.count < 1 || parsed.missingTestConfig > 0}
                    label="保存检测"
                    pending={pending}
                />
            </FieldGroup>
        </form>
    );
}

/* ------------------------------------------------------------ 实训 */

export function TaskForm({ versionId, task, nextPosition }: { versionId: string; task?: TeacherTask; nextPosition: number }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(saveTaskAction, {});
    const [autoWeight, setAutoWeight] = useState(String(task?.autoTestWeight ?? 60));
    const [manualWeight, setManualWeight] = useState(String(task?.manualWeight ?? 40));
    const totalWeight = Number(autoWeight || 0) + Number(manualWeight || 0);

    return (
        <form action={action}>
            <FieldGroup className="gap-6">
                <input name="versionId" type="hidden" value={versionId} />
                <input name="taskId" type="hidden" value={task?.id ?? ""} />

                <FieldSet className="gap-5">
                    <FieldLegend variant="label">基本信息</FieldLegend>
                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                        <Field className="sm:col-span-2">
                            <FieldLabel htmlFor={`${fieldId}-title`}>实训名称</FieldLabel>
                            <Input
                                className="min-h-11"
                                defaultValue={task?.title ?? ""}
                                id={`${fieldId}-title`}
                                maxLength={180}
                                name="title"
                                required
                            />
                        </Field>
                        <Field>
                            <FieldLabel htmlFor={`${fieldId}-slug`}>实训标识</FieldLabel>
                            <Input
                                autoCapitalize="none"
                                className="min-h-11 font-mono"
                                defaultValue={task?.slug ?? ""}
                                id={`${fieldId}-slug`}
                                maxLength={100}
                                name="slug"
                                pattern="[a-z0-9\-]{2,100}"
                                required
                                spellCheck={false}
                            />
                        </Field>
                        <Field>
                            <FieldLabel htmlFor={`${fieldId}-position`}>排序</FieldLabel>
                            <Input
                                className="min-h-11"
                                defaultValue={task?.position ?? nextPosition}
                                id={`${fieldId}-position`}
                                min={0}
                                name="position"
                                required
                                type="number"
                            />
                        </Field>
                    </div>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-environment`}>运行环境标识</FieldLabel>
                        <Input
                            autoCapitalize="none"
                            className="min-h-11 font-mono"
                            defaultValue={task?.environmentKey ?? "python-basic-3.12"}
                            id={`${fieldId}-environment`}
                            maxLength={100}
                            name="environmentKey"
                            required
                            spellCheck={false}
                        />
                        <FieldDescription>需与平台管理员登记的受管环境标识一致。</FieldDescription>
                    </Field>
                    <Field orientation="horizontal">
                        <Checkbox defaultChecked={task?.required ?? true} id={`${fieldId}-required`} name="required" />
                        <FieldLabel htmlFor={`${fieldId}-required`}>必修实训</FieldLabel>
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-instructions`}>实训说明（Markdown）</FieldLabel>
                        <Textarea
                            className="min-h-40 font-mono text-sm"
                            defaultValue={task?.instructionsMarkdown ?? ""}
                            id={`${fieldId}-instructions`}
                            maxLength={100000}
                            name="instructions"
                        />
                    </Field>
                </FieldSet>

                <FieldSet className="gap-5 border-t pt-6">
                    <FieldLegend variant="label">时间与评分规则</FieldLegend>
                    <div className="grid gap-5 sm:grid-cols-2">
                        <DateTimeField
                            defaultValue={task?.availableFrom ?? null}
                            id={`${fieldId}-available-from`}
                            label="开放时间"
                            name="availableFrom"
                            timeZone={COURSE_EDIT_TIMEZONE}
                        />
                        <DateTimeField
                            defaultValue={task?.dueAt ?? null}
                            id={`${fieldId}-due-at`}
                            label="截止时间"
                            name="dueAt"
                            timeZone={COURSE_EDIT_TIMEZONE}
                        />
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                        <Field data-invalid={totalWeight !== 100 || undefined}>
                            <FieldLabel htmlFor={`${fieldId}-auto-weight`}>自动测试权重（%）</FieldLabel>
                            <Input
                                className="min-h-11"
                                id={`${fieldId}-auto-weight`}
                                max={100}
                                min={0}
                                name="autoTestWeight"
                                onChange={(event) => setAutoWeight(event.target.value)}
                                required
                                type="number"
                                value={autoWeight}
                            />
                        </Field>
                        <Field data-invalid={totalWeight !== 100 || undefined}>
                            <FieldLabel htmlFor={`${fieldId}-manual-weight`}>教师评分权重（%）</FieldLabel>
                            <Input
                                className="min-h-11"
                                id={`${fieldId}-manual-weight`}
                                max={100}
                                min={0}
                                name="manualWeight"
                                onChange={(event) => setManualWeight(event.target.value)}
                                required
                                type="number"
                                value={manualWeight}
                            />
                        </Field>
                        <Field>
                            <FieldLabel htmlFor={`${fieldId}-passing-score`}>实训通过分数</FieldLabel>
                            <Input
                                className="min-h-11"
                                defaultValue={task?.passingScore ?? 60}
                                id={`${fieldId}-passing-score`}
                                max={100}
                                min={0}
                                name="passingScore"
                                required
                                type="number"
                            />
                        </Field>
                        <Field data-invalid={totalWeight !== 100 || undefined}>
                            <FieldLabel htmlFor={`${fieldId}-weight-total`}>权重合计</FieldLabel>
                            <p
                                className="flex min-h-11 items-center text-sm font-medium tabular-nums"
                                id={`${fieldId}-weight-total`}>
                                {totalWeight}%
                                {totalWeight !== 100 ? <span className="ms-2 text-destructive">必须为 100%</span> : null}
                            </p>
                        </Field>
                        <Field>
                            <FieldLabel htmlFor={`${fieldId}-min-auto`}>自动测试最低分（可选）</FieldLabel>
                            <Input
                                className="min-h-11"
                                defaultValue={task?.minimumAutoScore ?? ""}
                                id={`${fieldId}-min-auto`}
                                max={100}
                                min={0}
                                name="minimumAutoScore"
                                type="number"
                            />
                        </Field>
                        <Field>
                            <FieldLabel htmlFor={`${fieldId}-min-manual`}>教师评分最低分（可选）</FieldLabel>
                            <Input
                                className="min-h-11"
                                defaultValue={task?.minimumManualScore ?? ""}
                                id={`${fieldId}-min-manual`}
                                max={100}
                                min={0}
                                name="minimumManualScore"
                                type="number"
                            />
                        </Field>
                    </div>
                </FieldSet>

                <FieldSet className="gap-5 border-t pt-6">
                    <FieldLegend variant="label">Notebook 与测试配置</FieldLegend>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-template`}>Notebook 模板（JSON）</FieldLabel>
                        <Textarea
                            className="min-h-40 font-mono text-xs"
                            defaultValue={stringify(task?.notebookTemplate, "{}")}
                            id={`${fieldId}-template`}
                            name="template"
                            spellCheck={false}
                        />
                        <FieldDescription>模板中不可编辑的单元会锁定给学员。</FieldDescription>
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-test-config`}>自动测试配置（JSON）</FieldLabel>
                        <Textarea
                            className="min-h-32 font-mono text-xs"
                            defaultValue={stringify(task?.testConfig, "{}")}
                            id={`${fieldId}-test-config`}
                            name="testConfig"
                            spellCheck={false}
                        />
                        <FieldDescription>隐藏用例不会展示给学员。</FieldDescription>
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-rubric`}>教师评分量规（JSON）</FieldLabel>
                        <Textarea
                            className="min-h-32 font-mono text-xs"
                            defaultValue={stringify(task?.gradingRubric, "{}")}
                            id={`${fieldId}-rubric`}
                            name="gradingRubric"
                            spellCheck={false}
                        />
                        <FieldDescription>
                            形如 {"{ criteria: [{ id, label, max_score }] }"}，各项 max_score 合计须为
                            100，评分页会按此量规逐项打分。
                        </FieldDescription>
                    </Field>
                </FieldSet>

                <FormNotice state={state} />
                <FormActions label={task ? "保存实训" : "新增实训"} pending={pending} />
            </FieldGroup>
        </form>
    );
}

/* ------------------------------------------------------------ 提交审核 */

export function SubmitReviewForm({
    courseId,
    validation,
}: {
    courseId: string;
    validation: { hasRequiredLesson: boolean; hasAllChecks: boolean; hasRequiredTask: boolean };
}) {
    const [state, action, pending] = useActionState(submitCourseAction, {});
    const ready = validation.hasRequiredLesson && validation.hasAllChecks && validation.hasRequiredTask;

    const checks = [
        { ok: validation.hasRequiredLesson, label: "包含必修章节" },
        { ok: validation.hasAllChecks, label: "每个必修章节都已配置检测" },
        { ok: validation.hasRequiredTask, label: "包含必修实训任务" },
    ];

    return (
        <form action={action}>
            <FieldGroup className="gap-5">
                <input name="courseId" type="hidden" value={courseId} />
                <ul className="flex flex-col divide-y divide-border border-y">
                    {checks.map((check) => (
                        <li className="flex items-center justify-between gap-3 py-3 text-sm" key={check.label}>
                            <span>{check.label}</span>
                            <Badge variant={check.ok ? "default" : "outline"}>{check.ok ? "已满足" : "未满足"}</Badge>
                        </li>
                    ))}
                </ul>
                <FieldDescription>提交后版本将锁定，等待管理员审核。审核期间不能编辑章节或实训内容。</FieldDescription>
                <FormNotice state={state} />
                <div className="flex flex-wrap items-center gap-3">
                    <Button className="min-h-11" disabled={pending || !ready} type="submit">
                        {pending ? (
                            <Spinner aria-hidden="true" data-icon="inline-start" />
                        ) : (
                            <Send aria-hidden="true" data-icon="inline-start" />
                        )}
                        {pending ? "正在提交…" : "提交审核"}
                    </Button>
                    {!ready ? <p className="text-sm text-muted-foreground">完成上方检查项后才能提交审核。</p> : null}
                </div>
            </FieldGroup>
        </form>
    );
}

export function ReadOnlyQuestions({ questions }: { questions: StoredQuestion[] }) {
    if (!questions.length) return <p className="text-sm text-muted-foreground">未配置题目。</p>;
    return (
        <div className="flex flex-col gap-3">
            {questions.map((question, index) => (
                <div className="rounded-lg border p-4" key={question.id}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-medium">
                            <span className="text-muted-foreground tabular-nums">{index + 1}.</span> {question.promptMarkdown}
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                            <Badge variant="secondary">{questionKindLabel(question.kind)}</Badge>
                            <span className="text-sm text-muted-foreground tabular-nums">{question.points} 分</span>
                        </span>
                    </div>
                    <ul className="mt-3 flex flex-col gap-1.5 text-sm">
                        {question.options.map((option) => (
                            <li className="flex items-center justify-between gap-2" key={option.id}>
                                <span>
                                    <span className="font-mono text-xs text-muted-foreground">{option.id}</span> {option.label}
                                </span>
                                {Array.isArray(question.correctAnswer)
                                    ? question.correctAnswer.includes(option.id) && <Badge variant="default">答案</Badge>
                                    : question.correctAnswer === option.id && <Badge variant="default">答案</Badge>}
                            </li>
                        ))}
                    </ul>
                    {question.kind === "python" ? <JsonBlock title="自动判分配置" value={question.testConfig} /> : null}
                </div>
            ))}
        </div>
    );
}

export function JsonBlock({ title, value }: { title: string; value: unknown }) {
    return (
        <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">{title}</p>
            <CodeBlock size="sm">
                <CodeBlockContent wrap>{stringify(value, "{}")}</CodeBlockContent>
            </CodeBlock>
        </div>
    );
}
