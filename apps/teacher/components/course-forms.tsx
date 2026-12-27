"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, Save, Send } from "lucide-react";

import type { TeacherLesson, TeacherTask } from "@zentrix/package-api_client/types";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription } from "@zentrix/package-shadcn_ui/components/alert";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { Checkbox } from "@zentrix/package-shadcn_ui/components/checkbox";
import { TeacherCodeCell } from "@/components/teacher-code-cell";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@zentrix/package-shadcn_ui/components/collapsible";
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@zentrix/package-shadcn_ui/components/field";
import { Input } from "@zentrix/package-shadcn_ui/components/input";
import { Spinner } from "@zentrix/package-shadcn_ui/components/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@zentrix/package-shadcn_ui/components/tabs";
import { Textarea } from "@zentrix/package-shadcn_ui/components/textarea";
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
import {
    AssessmentQuestionsEditor,
    NotebookTemplateEditor,
    RubricEditor,
    TestCasesEditor,
} from "@/components/course-config-editors";
import { MarkdownContent } from "@/components/markdown-content";
import { COURSE_EDIT_TIMEZONE, questionKindLabel, stringify } from "@/lib/format";

const SAVE_FAILED = "保存失败，请检查输入后重试。";
const SAVED = "已保存。";

function FormNotice({ state }: { state: TeacherActionState }) {
    const noticeRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (state.success) {
            const form = noticeRef.current?.closest("form") ?? null;
            window.dispatchEvent(new CustomEvent("course-item-dialog:saved", { detail: form }));
        }
    }, [state]);

    if (state.error) {
        return (
            <div ref={noticeRef}>
                <ToastAlert role="alert" variant="destructive">
                    <AlertTriangle aria-hidden="true" />
                    <AlertDescription>{SAVE_FAILED}</AlertDescription>
                </ToastAlert>
            </div>
        );
    }
    if (state.success) {
        return (
            <div ref={noticeRef}>
                <ToastAlert role="status">
                    <AlertDescription>{SAVED}</AlertDescription>
                </ToastAlert>
            </div>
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
    section = "all",
}: {
    versionId: string;
    lesson?: TeacherLesson;
    nextPosition: number;
    section?: "all" | "details" | "content";
}) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(saveLessonAction, {});
    const [content, setContent] = useState(lesson?.contentMarkdown ?? "");
    return (
        <form action={action}>
            <FieldGroup className="gap-5">
                <input name="versionId" type="hidden" value={versionId} />
                <input name="lessonId" type="hidden" value={lesson?.id ?? ""} />
                {section !== "content" ? (
                    <FieldGroup className="gap-5">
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
                    </FieldGroup>
                ) : null}
                {section !== "details" ? (
                    <FieldGroup className="gap-5">
                        <Field>
                            <FieldLabel htmlFor={`${fieldId}-content`}>Markdown 内容</FieldLabel>
                            <TeacherCodeCell
                                aria-label="章节 Markdown 内容"
                                cellType="markdown"
                                id={`${fieldId}-content`}
                                language="markdown"
                                onValueChange={(next) => setContent(next.slice(0, 250000))}
                                value={content}
                            />
                            <input name="content" type="hidden" value={content} />
                            <Collapsible className="rounded-lg border">
                                <CollapsibleTrigger className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-start text-sm font-medium">
                                    预览学员内容 <Badge variant="secondary">{content.trim() ? "Markdown" : "空白"}</Badge>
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
                        </Field>
                    </FieldGroup>
                ) : null}
                <FormNotice state={state} />
                <FormActions label={lesson ? "保存章节" : "新增章节"} pending={pending} />
            </FieldGroup>
        </form>
    );
}

/* ------------------------------------------------------------ 章节检测 */

type StoredQuestion = NonNullable<TeacherLesson["check"]>["questions"][number];

export function LessonCheckForm({ versionId, lesson }: { versionId: string; lesson: TeacherLesson }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(saveLessonCheckAction, {});
    const [questionsValid, setQuestionsValid] = useState(false);
    return (
        <form action={action}>
            <input name="versionId" type="hidden" value={versionId} />
            <input name="lessonId" type="hidden" value={lesson.id} />
            <FieldGroup className="gap-5">
                <Tabs className="min-w-0 gap-5" defaultValue="details">
                    <TabsList aria-label={`章节 ${lesson.title} 检测设置`} className="min-h-11 w-full" variant="line">
                        <TabsTrigger className="min-h-11 px-4" value="details">
                            检测设置
                        </TabsTrigger>
                        <TabsTrigger className="min-h-11 px-4" value="questions">
                            题目
                        </TabsTrigger>
                    </TabsList>
                    <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="details">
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
                    </TabsContent>
                    <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="questions">
                        <AssessmentQuestionsEditor value={lesson.check?.questions ?? []} onValidityChange={setQuestionsValid} />
                    </TabsContent>
                </Tabs>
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
                <FormActions disabled={!questionsValid} label="保存检测" pending={pending} />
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
    const [notebookValid, setNotebookValid] = useState(false);
    const [testsValid, setTestsValid] = useState(false);
    const [rubricValid, setRubricValid] = useState(false);
    const [instructions, setInstructions] = useState(task?.instructionsMarkdown ?? "");
    const totalWeight = Number(autoWeight || 0) + Number(manualWeight || 0);

    return (
        <form action={action}>
            <FieldGroup className="gap-6">
                <input name="versionId" type="hidden" value={versionId} />
                <input name="taskId" type="hidden" value={task?.id ?? ""} />
                <Tabs className="min-w-0 gap-5" defaultValue="basic">
                    <TabsList aria-label="实训配置" className="min-h-11 w-full max-w-full flex-wrap" variant="line">
                        <TabsTrigger className="min-h-11 px-4" value="basic">
                            基本信息
                        </TabsTrigger>
                        <TabsTrigger className="min-h-11 px-4" value="schedule">
                            时间与评分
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
                    <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="basic">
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
                                <TeacherCodeCell
                                    aria-label="实训说明 Markdown"
                                    cellType="markdown"
                                    id={`${fieldId}-instructions`}
                                    language="markdown"
                                    onValueChange={(value) => setInstructions(value.slice(0, 100000))}
                                    value={instructions}
                                />
                                <input name="instructions" type="hidden" value={instructions} />
                            </Field>
                        </FieldSet>
                    </TabsContent>
                    <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="schedule">
                        <FieldSet className="gap-5">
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
                                        {totalWeight !== 100 ? (
                                            <span className="ms-2 text-destructive">必须为 100%</span>
                                        ) : null}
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
                            </div>
                        </FieldSet>
                    </TabsContent>
                    <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="tests">
                        <FieldSet className="gap-5">
                            <TestCasesEditor
                                label="自动测试"
                                description="IO 模式比较输入与标准输出；pytest 模式运行断言代码。隐藏用例不会向学员公开。"
                                value={task?.testConfig}
                                onValidityChange={setTestsValid}
                            />
                        </FieldSet>
                    </TabsContent>
                    <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="rubric">
                        <FieldSet className="gap-5">
                            <RubricEditor value={task?.gradingRubric} onValidityChange={setRubricValid} />
                        </FieldSet>
                    </TabsContent>
                    <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="notebook">
                        <FieldSet className="gap-5">
                            <NotebookTemplateEditor value={task?.notebookTemplate} onValidityChange={setNotebookValid} />
                        </FieldSet>
                    </TabsContent>
                </Tabs>
                <FormNotice state={state} />
                <FormActions
                    disabled={totalWeight !== 100 || !notebookValid || !testsValid || !rubricValid}
                    label={task ? "保存实训" : "新增实训"}
                    pending={pending}
                />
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
                        {(question.kind === "boolean"
                            ? [
                                  { id: "true", label: question.options[0]?.label || "正确" },
                                  { id: "false", label: question.options[1]?.label || "错误" },
                              ]
                            : question.options
                        ).map((option) => (
                            <li className="flex items-center justify-between gap-2" key={option.id}>
                                <span>
                                    <span className="font-mono text-xs text-muted-foreground">{option.id}</span> {option.label}
                                </span>
                                {Array.isArray(question.correctAnswer)
                                    ? question.correctAnswer.includes(option.id) && <Badge variant="default">答案</Badge>
                                    : (question.kind === "boolean"
                                          ? String(question.correctAnswer) === option.id
                                          : question.correctAnswer === option.id) && <Badge variant="default">答案</Badge>}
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
            <pre className="max-h-96 overflow-auto rounded-lg bg-muted p-3 text-xs leading-5">{stringify(value)}</pre>
        </div>
    );
}
