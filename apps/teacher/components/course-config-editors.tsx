"use client";

import { useEffect, useId, useState } from "react";
import { ArrowDown, ArrowUp, FilePlus2, Trash2 } from "lucide-react";

import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { Checkbox } from "@zentrix/package-shadcn_ui/components/checkbox";
import { TeacherCodeCell } from "@/components/teacher-code-cell";
import { Field, FieldDescription, FieldLabel, FieldSet, FieldLegend } from "@zentrix/package-shadcn_ui/components/field";
import { Input } from "@zentrix/package-shadcn_ui/components/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@zentrix/package-shadcn_ui/components/select";
import { Textarea } from "@zentrix/package-shadcn_ui/components/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@zentrix/package-shadcn_ui/components/tabs";
import type { TeacherLesson } from "@zentrix/package-api_client/types";
import {
    makeKey,
    toTestDraft,
    serializeTests,
    validateTests,
    toRubricDraft,
    serializeRubric,
    validateRubric,
    toNotebookDraft,
    serializeNotebook,
    validateNotebook,
    toQuestionDrafts,
    newQuestion,
    serializeQuestions,
    validateQuestions,
    type TestMode,
    type TestCaseDraft,
    type TestConfigValue,
    type RubricDraft,
    type NotebookCellDraft,
    type AssessmentKind,
    type QuestionDraft,
    type ChoiceDraft,
} from "@/lib/course-config";

export function TestCasesEditor({
    label,
    description,
    value,
    name = "testConfig",
    onChange,
    onDraftChange,
    onValidityChange,
}: {
    label: string;
    description: string;
    value?: unknown;
    name?: string | null;
    onChange?: (value: TestConfigValue) => void;
    onDraftChange?: (mode: TestMode, tests: TestCaseDraft[]) => void;
    onValidityChange?: (valid: boolean) => void;
}) {
    const fieldId = useId();
    const [initial] = useState(() => toTestDraft(value));
    const [mode, setMode] = useState<TestMode>(initial.mode);
    const [tests, setTests] = useState<TestCaseDraft[]>(initial.tests);
    const error = validateTests(mode, tests, name === null ? 262144 : 1048576);
    useEffect(() => onValidityChange?.(error === null), [error, onValidityChange]);

    const updateTest = (key: string, patch: Partial<TestCaseDraft>) => {
        const next = tests.map((test) => (test.key === key ? { ...test, ...patch } : test));
        setTests(next);
        onChange?.(serializeTests(mode, next));
        onDraftChange?.(mode, next);
    };
    const updateMode = (nextMode: TestMode) => {
        setMode(nextMode);
        onChange?.(serializeTests(nextMode, tests));
        onDraftChange?.(nextMode, tests);
    };
    const addTest = () => {
        const next = [
            ...tests,
            { key: makeKey(), visibility: "public" as const, points: "1", input: "", expectedOutput: "", code: "" },
        ];
        setTests(next);
        onChange?.(serializeTests(mode, next));
        onDraftChange?.(mode, next);
    };
    const removeTest = (key: string) => {
        const next = tests.filter((test) => test.key !== key);
        setTests(next);
        onChange?.(serializeTests(mode, next));
        onDraftChange?.(mode, next);
    };

    return (
        <FieldSet className="gap-5">
            <FieldLegend variant="label">{label}</FieldLegend>
            <Field>
                <FieldLabel htmlFor={`${fieldId}-mode`}>测试类型</FieldLabel>
                <Select
                    items={[
                        { value: "io", label: "输入与预期输出（IO）" },
                        { value: "pytest", label: "Python 断言（pytest）" },
                    ]}
                    onValueChange={(next) => {
                        if (next === "io" || next === "pytest") updateMode(next);
                    }}
                    value={mode}>
                    <SelectTrigger className="min-h-11 w-full sm:max-w-sm" id={`${fieldId}-mode`}>
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectGroup>
                            <SelectItem value="io">输入与预期输出（IO）</SelectItem>
                            <SelectItem value="pytest">Python 断言（pytest）</SelectItem>
                        </SelectGroup>
                    </SelectContent>
                </Select>
                <FieldDescription>{description}</FieldDescription>
            </Field>

            <div className="flex flex-col gap-4">
                {tests.map((test, index) => (
                    <FieldSet className="gap-4 rounded-lg border p-4" key={test.key}>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <FieldLegend variant="label">用例 {index + 1}</FieldLegend>
                            <Button
                                aria-label={`删除用例 ${index + 1}`}
                                className="min-h-10 min-w-10"
                                onClick={() => removeTest(test.key)}
                                size="icon"
                                type="button"
                                variant="destructive">
                                <Trash2 aria-hidden="true" />
                            </Button>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field>
                                <FieldLabel htmlFor={`${fieldId}-${test.key}-visibility`}>学员可见性</FieldLabel>
                                <Select
                                    onValueChange={(next) => {
                                        if (next === "public" || next === "hidden") updateTest(test.key, { visibility: next });
                                    }}
                                    value={test.visibility}>
                                    <SelectTrigger className="min-h-11 w-full" id={`${fieldId}-${test.key}-visibility`}>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectGroup>
                                            <SelectItem value="public">公开用例</SelectItem>
                                            <SelectItem value="hidden">隐藏用例</SelectItem>
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            </Field>
                            <Field>
                                <FieldLabel htmlFor={`${fieldId}-${test.key}-points`}>分值</FieldLabel>
                                <Input
                                    className="min-h-11"
                                    id={`${fieldId}-${test.key}-points`}
                                    min={0.01}
                                    onChange={(event) => updateTest(test.key, { points: event.target.value })}
                                    step="any"
                                    type="number"
                                    value={test.points}
                                />
                            </Field>
                        </div>
                        {mode === "io" ? (
                            <div className="grid gap-4 sm:grid-cols-2">
                                <Field>
                                    <FieldLabel htmlFor={`${fieldId}-${test.key}-input`}>标准输入</FieldLabel>
                                    <Textarea
                                        className="min-h-24 font-mono text-sm"
                                        id={`${fieldId}-${test.key}-input`}
                                        onChange={(event) => updateTest(test.key, { input: event.target.value })}
                                        value={test.input}
                                    />
                                </Field>
                                <Field>
                                    <FieldLabel htmlFor={`${fieldId}-${test.key}-expected`}>预期输出</FieldLabel>
                                    <Textarea
                                        className="min-h-24 font-mono text-sm"
                                        id={`${fieldId}-${test.key}-expected`}
                                        onChange={(event) => updateTest(test.key, { expectedOutput: event.target.value })}
                                        value={test.expectedOutput}
                                    />
                                </Field>
                            </div>
                        ) : (
                            <Field>
                                <FieldLabel htmlFor={`${fieldId}-${test.key}-code`}>pytest 断言代码</FieldLabel>
                                <TeacherCodeCell
                                    aria-label={`pytest 断言代码 ${index + 1}`}
                                    cellType="code"
                                    id={test.key}
                                    language="python"
                                    onValueChange={(code) => updateTest(test.key, { code })}
                                    value={test.code}
                                />
                                <FieldDescription>直接填写针对学员代码运行的 Python 断言。</FieldDescription>
                            </Field>
                        )}
                    </FieldSet>
                ))}
            </div>

            <Button className="min-h-11 w-fit" disabled={tests.length >= 100} onClick={addTest} type="button" variant="outline">
                <FilePlus2 aria-hidden="true" data-icon="inline-start" />
                添加测试用例
            </Button>
            {error ? (
                <p className="text-sm text-destructive" role="alert">
                    {error}
                </p>
            ) : null}
            {name ? <input name={name} type="hidden" value={JSON.stringify(serializeTests(mode, tests))} /> : null}
        </FieldSet>
    );
}

export function RubricEditor({ value, onValidityChange }: { value?: unknown; onValidityChange?: (valid: boolean) => void }) {
    const fieldId = useId();
    const [criteria, setCriteria] = useState(() => toRubricDraft(value));
    const total = Math.round(criteria.reduce((sum, criterion) => sum + Number(criterion.maxScore || 0), 0) * 100) / 100;
    const error = validateRubric(criteria);
    useEffect(() => onValidityChange?.(error === null), [error, onValidityChange]);
    const updateCriterion = (key: string, patch: Partial<RubricDraft>) =>
        setCriteria((current) => current.map((criterion) => (criterion.key === key ? { ...criterion, ...patch } : criterion)));

    return (
        <FieldSet className="gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <FieldLegend variant="label">教师评分量规</FieldLegend>
                <Badge variant={total === 100 ? "secondary" : "outline"}>合计 {total}%</Badge>
            </div>
            <FieldDescription>评分项 ID 会用于评分记录，保存后请勿随意更改。各项分值合计须为 100。</FieldDescription>
            {criteria.map((criterion, index) => (
                <FieldSet
                    className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_7rem_auto]"
                    key={criterion.key}>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-${criterion.key}-id`}>评分项 ID</FieldLabel>
                        <Input
                            autoCapitalize="none"
                            className="min-h-11 font-mono"
                            id={`${fieldId}-${criterion.key}-id`}
                            maxLength={60}
                            onChange={(event) => updateCriterion(criterion.key, { id: event.target.value })}
                            pattern="[a-z0-9_-]{2,60}"
                            spellCheck={false}
                            value={criterion.id}
                        />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-${criterion.key}-label`}>评分项名称</FieldLabel>
                        <Input
                            className="min-h-11"
                            id={`${fieldId}-${criterion.key}-label`}
                            maxLength={120}
                            onChange={(event) => updateCriterion(criterion.key, { label: event.target.value })}
                            value={criterion.label}
                        />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-${criterion.key}-score`}>分值</FieldLabel>
                        <Input
                            className="min-h-11"
                            id={`${fieldId}-${criterion.key}-score`}
                            min={0.01}
                            onChange={(event) => updateCriterion(criterion.key, { maxScore: event.target.value })}
                            step="any"
                            type="number"
                            value={criterion.maxScore}
                        />
                    </Field>
                    <Button
                        aria-label={`删除评分项 ${index + 1}`}
                        className="min-h-11 min-w-11 self-end"
                        onClick={() => setCriteria((current) => current.filter((item) => item.key !== criterion.key))}
                        size="icon"
                        type="button"
                        variant="destructive">
                        <Trash2 aria-hidden="true" />
                    </Button>
                </FieldSet>
            ))}
            <Button
                className="min-h-11 w-fit"
                disabled={criteria.length >= 20}
                onClick={() => setCriteria((current) => [...current, { key: makeKey(), id: "", label: "", maxScore: "" }])}
                type="button"
                variant="outline">
                <FilePlus2 aria-hidden="true" data-icon="inline-start" />
                添加评分项
            </Button>
            {error ? (
                <p className="text-sm text-destructive" role="alert">
                    {error}
                </p>
            ) : null}
            <input name="gradingRubric" type="hidden" value={JSON.stringify(serializeRubric(criteria))} />
        </FieldSet>
    );
}

export function NotebookTemplateEditor({
    value,
    name = "notebookTemplate",
    onValidityChange,
}: {
    value?: unknown;
    name?: string;
    onValidityChange?: (valid: boolean) => void;
}) {
    const fieldId = useId();
    const [draft, setDraft] = useState(() => toNotebookDraft(value));
    const error = validateNotebook(draft);
    useEffect(() => onValidityChange?.(error === null), [error, onValidityChange]);
    const updateCell = (key: string, patch: Partial<NotebookCellDraft>) =>
        setDraft((current) => ({
            ...current,
            cells: current.cells.map((cell) => (cell.key === key ? { ...cell, ...patch } : cell)),
        }));
    const moveCell = (index: number, direction: -1 | 1) =>
        setDraft((current) => {
            const nextIndex = index + direction;
            if (nextIndex < 0 || nextIndex >= current.cells.length) return current;
            const cells = [...current.cells];
            [cells[index], cells[nextIndex]] = [cells[nextIndex]!, cells[index]!];
            return { ...current, cells };
        });
    const addCell = (cellType: "code" | "markdown") =>
        setDraft((current) => ({
            ...current,
            cells: [
                ...current.cells,
                {
                    key: makeKey(),
                    id: `cell-${makeKey().slice(0, 24)}`,
                    cellType,
                    source: "",
                    editable: true,
                    base: {},
                },
            ],
        }));

    return (
        <FieldSet className="gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <FieldLegend variant="label">Notebook 模板</FieldLegend>
                <Badge variant="secondary">{draft.cells.length} / 100 个单元</Badge>
            </div>
            <FieldDescription>
                锁定单元会原样提供给学员；可编辑单元允许学员修改。支持 Markdown 说明和 Python 代码单元。
            </FieldDescription>
            {draft.cells.map((cell, index) => (
                <FieldSet className="gap-4 rounded-lg border p-4" key={cell.key}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <FieldLegend variant="label">单元 {index + 1}</FieldLegend>
                        <div className="flex items-center gap-1">
                            <Button
                                aria-label={`单元 ${index + 1} 上移`}
                                className="min-h-10 min-w-10"
                                disabled={index === 0}
                                onClick={() => moveCell(index, -1)}
                                size="icon"
                                type="button"
                                variant="ghost">
                                <ArrowUp aria-hidden="true" />
                            </Button>
                            <Button
                                aria-label={`单元 ${index + 1} 下移`}
                                className="min-h-10 min-w-10"
                                disabled={index === draft.cells.length - 1}
                                onClick={() => moveCell(index, 1)}
                                size="icon"
                                type="button"
                                variant="ghost">
                                <ArrowDown aria-hidden="true" />
                            </Button>
                            <Button
                                aria-label={`删除单元 ${index + 1}`}
                                className="min-h-10 min-w-10"
                                disabled={draft.cells.length <= 1}
                                onClick={() =>
                                    setDraft((current) => ({
                                        ...current,
                                        cells: current.cells.filter((item) => item.key !== cell.key),
                                    }))
                                }
                                size="icon"
                                type="button"
                                variant="destructive">
                                <Trash2 aria-hidden="true" />
                            </Button>
                        </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field>
                            <FieldLabel htmlFor={`${fieldId}-${cell.key}-type`}>单元类型</FieldLabel>
                            <Select
                                onValueChange={(next) => {
                                    if (next === "code" || next === "markdown") updateCell(cell.key, { cellType: next });
                                }}
                                value={cell.cellType}>
                                <SelectTrigger className="min-h-11 w-full" id={`${fieldId}-${cell.key}-type`}>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectItem value="markdown">Markdown 说明</SelectItem>
                                        <SelectItem value="code">Python 代码</SelectItem>
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        </Field>
                        <Field>
                            <FieldLabel htmlFor={`${fieldId}-${cell.key}-id`}>单元 ID</FieldLabel>
                            <Input
                                autoCapitalize="none"
                                className="min-h-11 font-mono"
                                id={`${fieldId}-${cell.key}-id`}
                                maxLength={80}
                                onChange={(event) => updateCell(cell.key, { id: event.target.value })}
                                spellCheck={false}
                                value={cell.id}
                            />
                        </Field>
                    </div>
                    <Field orientation="horizontal">
                        <Checkbox
                            checked={cell.editable}
                            id={`${fieldId}-${cell.key}-editable`}
                            onCheckedChange={(checked) => updateCell(cell.key, { editable: checked === true })}
                        />
                        <FieldLabel htmlFor={`${fieldId}-${cell.key}-editable`}>允许学员编辑此单元</FieldLabel>
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-${cell.key}-source`}>
                            {cell.cellType === "code" ? "Python 代码" : "Markdown 内容"}
                        </FieldLabel>
                        <TeacherCodeCell
                            aria-label={`${cell.cellType === "code" ? "Python" : "Markdown"} 单元内容`}
                            cellType={cell.cellType}
                            id={cell.id}
                            language={cell.cellType === "code" ? "python" : "markdown"}
                            onValueChange={(source) => updateCell(cell.key, { source })}
                            value={cell.source}
                        />
                    </Field>
                </FieldSet>
            ))}
            <div className="flex flex-wrap gap-3">
                <Button
                    className="min-h-11"
                    disabled={draft.cells.length >= 100}
                    onClick={() => addCell("markdown")}
                    type="button"
                    variant="outline">
                    <FilePlus2 aria-hidden="true" data-icon="inline-start" />
                    添加 Markdown 单元
                </Button>
                <Button
                    className="min-h-11"
                    disabled={draft.cells.length >= 100}
                    onClick={() => addCell("code")}
                    type="button"
                    variant="outline">
                    <FilePlus2 aria-hidden="true" data-icon="inline-start" />
                    添加 Python 单元
                </Button>
            </div>
            {error ? (
                <p className="text-sm text-destructive" role="alert">
                    {error}
                </p>
            ) : null}
            {name ? <input name={name} type="hidden" value={JSON.stringify(serializeNotebook(draft))} /> : null}
        </FieldSet>
    );
}

export function AssessmentQuestionsEditor({
    value,
    onValidityChange,
}: {
    value: NonNullable<TeacherLesson["check"]>["questions"];
    onValidityChange?: (valid: boolean) => void;
}) {
    const fieldId = useId();
    const [questions, setQuestions] = useState(() => toQuestionDrafts(value));
    const [activeQuestionKey, setActiveQuestionKey] = useState(() => toQuestionDrafts(value)[0]?.key ?? "empty");
    const error = validateQuestions(questions);
    useEffect(() => onValidityChange?.(error === null), [error, onValidityChange]);

    const updateQuestion = (key: string, patch: Partial<QuestionDraft>) =>
        setQuestions((current) => current.map((question) => (question.key === key ? { ...question, ...patch } : question)));
    const updateOption = (question: QuestionDraft, optionKey: string, patch: Partial<ChoiceDraft>) => {
        const previousId = question.options.find((option) => option.key === optionKey)?.id;
        updateQuestion(question.key, {
            options: question.options.map((option) => (option.key === optionKey ? { ...option, ...patch } : option)),
            answer:
                patch.id === undefined ? question.answer : question.answer.map((id) => (id === previousId ? patch.id! : id)),
        });
    };
    const selectKind = (question: QuestionDraft, kind: AssessmentKind) => {
        if (kind === question.kind) return;
        const fresh = newQuestion(kind);
        const bothChoice =
            ["single_choice", "multiple_choice"].includes(kind) && ["single_choice", "multiple_choice"].includes(question.kind);
        updateQuestion(question.key, {
            ...fresh,
            key: question.key,
            prompt: question.prompt,
            points: question.points,
            ...(bothChoice
                ? {
                      options: question.options,
                      answer: kind === "single_choice" ? question.answer.slice(0, 1) : question.answer,
                  }
                : {}),
        });
    };
    const addOption = (question: QuestionDraft) => {
        let index = question.options.length + 1;
        while (question.options.some((option) => option.id === `option-${index}`)) index += 1;
        updateQuestion(question.key, { options: [...question.options, { key: makeKey(), id: `option-${index}`, label: "" }] });
    };
    const removeOption = (question: QuestionDraft, option: ChoiceDraft) =>
        updateQuestion(question.key, {
            options: question.options.filter((item) => item.key !== option.key),
            answer: question.answer.filter((id) => id !== option.id),
        });

    return (
        <FieldSet className="gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <FieldLegend variant="label">检测题目</FieldLegend>
                <Badge variant="secondary">{questions.length} / 100 道</Badge>
            </div>
            <FieldDescription>支持单选、多选、判断和 Python 编程题。题目按列表顺序展示，可按题号切换。</FieldDescription>
            <Tabs
                className="min-w-0 gap-4"
                onValueChange={(next) => setActiveQuestionKey(String(next))}
                value={questions.some((question) => question.key === activeQuestionKey) ? activeQuestionKey : "empty"}>
                <TabsList aria-label="检测题目序号" className="min-h-11 max-w-full flex-wrap" variant="line">
                    {questions.map((question, index) => (
                        <TabsTrigger className="min-h-11 px-3" key={question.key} value={question.key}>
                            第 {index + 1} 题
                        </TabsTrigger>
                    ))}
                    {!questions.length ? (
                        <TabsTrigger className="min-h-11 px-3" value="empty">
                            暂无题目
                        </TabsTrigger>
                    ) : null}
                </TabsList>
                {questions.map((question, index) => (
                    <TabsContent className="min-w-0 data-hidden:hidden" keepMounted key={question.key} value={question.key}>
                        <FieldSet className="flex flex-col gap-5 rounded-lg border p-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <FieldLegend variant="label">第 {index + 1} 题</FieldLegend>
                                <Button
                                    aria-label={`删除第 ${index + 1} 题`}
                                    className="min-h-10 min-w-10"
                                    onClick={() => {
                                        const next = questions.filter((item) => item.key !== question.key);
                                        setQuestions(next);
                                        if (activeQuestionKey === question.key) setActiveQuestionKey(next[0]?.key ?? "empty");
                                    }}
                                    size="icon"
                                    type="button"
                                    variant="destructive">
                                    <Trash2 aria-hidden="true" />
                                </Button>
                            </div>
                            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
                                <Field>
                                    <FieldLabel htmlFor={`${fieldId}-${question.key}-kind`}>题型</FieldLabel>
                                    <Select
                                        onValueChange={(next) => {
                                            if (["single_choice", "multiple_choice", "boolean", "python"].includes(next ?? ""))
                                                selectKind(question, next as AssessmentKind);
                                        }}
                                        value={question.kind}>
                                        <SelectTrigger className="min-h-11 w-full" id={`${fieldId}-${question.key}-kind`}>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectGroup>
                                                <SelectItem value="single_choice">单选题</SelectItem>
                                                <SelectItem value="multiple_choice">多选题</SelectItem>
                                                <SelectItem value="boolean">判断题</SelectItem>
                                                <SelectItem value="python">Python 编程题</SelectItem>
                                            </SelectGroup>
                                        </SelectContent>
                                    </Select>
                                </Field>
                                <Field>
                                    <FieldLabel htmlFor={`${fieldId}-${question.key}-points`}>分值</FieldLabel>
                                    <Input
                                        className="min-h-11"
                                        id={`${fieldId}-${question.key}-points`}
                                        min={0.01}
                                        onChange={(event) => updateQuestion(question.key, { points: event.target.value })}
                                        step="any"
                                        type="number"
                                        value={question.points}
                                    />
                                </Field>
                            </div>
                            <Field>
                                <FieldLabel htmlFor={`${fieldId}-${question.key}-prompt`}>题干（支持 Markdown）</FieldLabel>
                                <Textarea
                                    className="min-h-24"
                                    id={`${fieldId}-${question.key}-prompt`}
                                    maxLength={10000}
                                    onChange={(event) => updateQuestion(question.key, { prompt: event.target.value })}
                                    value={question.prompt}
                                />
                            </Field>
                            {question.kind === "python" ? (
                                <TestCasesEditor
                                    label="自动判分用例"
                                    description="编程题需配置 1–100 个 IO 或 pytest 用例。"
                                    name={null}
                                    value={serializeTests(question.mode, question.tests)}
                                    onDraftChange={(mode, tests) => updateQuestion(question.key, { mode, tests })}
                                />
                            ) : question.kind === "boolean" ? (
                                <FieldSet className="gap-4">
                                    <FieldLegend variant="label">选项文字</FieldLegend>
                                    {question.options.map((option, index) => (
                                        <Field key={option.key}>
                                            <FieldLabel htmlFor={`${fieldId}-${question.key}-boolean-option-${index}`}>
                                                {index === 0 ? "正确选项" : "错误选项"}
                                            </FieldLabel>
                                            <Input
                                                className="min-h-11"
                                                id={`${fieldId}-${question.key}-boolean-option-${index}`}
                                                maxLength={500}
                                                onChange={(event) =>
                                                    updateQuestion(question.key, {
                                                        options: question.options.map((item, itemIndex) =>
                                                            itemIndex === index ? { ...item, label: event.target.value } : item
                                                        ),
                                                    })
                                                }
                                                value={option.label}
                                            />
                                        </Field>
                                    ))}
                                    <Field>
                                        <FieldLabel htmlFor={`${fieldId}-${question.key}-boolean`}>正确答案</FieldLabel>
                                        <Select
                                            value={String(question.booleanAnswer)}
                                            onValueChange={(next) =>
                                                updateQuestion(question.key, { booleanAnswer: next === "true" })
                                            }>
                                            <SelectTrigger
                                                className="min-h-11 w-full sm:max-w-sm"
                                                id={`${fieldId}-${question.key}-boolean`}>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    <SelectItem value="true">正确</SelectItem>
                                                    <SelectItem value="false">错误</SelectItem>
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                        <FieldDescription>学员端会显示上面设置的两种选项文字。</FieldDescription>
                                    </Field>
                                </FieldSet>
                            ) : (
                                <div className="flex flex-col gap-4">
                                    {question.options.map((option) => (
                                        <FieldSet
                                            className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)]"
                                            key={option.key}>
                                            <Field>
                                                <FieldLabel htmlFor={`${fieldId}-${option.key}-id`}>选项 ID</FieldLabel>
                                                <Input
                                                    autoCapitalize="none"
                                                    className="min-h-11 font-mono"
                                                    id={`${fieldId}-${option.key}-id`}
                                                    maxLength={60}
                                                    onChange={(event) =>
                                                        updateOption(question, option.key, { id: event.target.value })
                                                    }
                                                    value={option.id}
                                                />
                                            </Field>
                                            <Field>
                                                <FieldLabel htmlFor={`${fieldId}-${option.key}-label`}>选项内容</FieldLabel>
                                                <Input
                                                    className="min-h-11"
                                                    id={`${fieldId}-${option.key}-label`}
                                                    onChange={(event) =>
                                                        updateOption(question, option.key, { label: event.target.value })
                                                    }
                                                    value={option.label}
                                                />
                                            </Field>
                                            <Field orientation="horizontal">
                                                <Checkbox
                                                    checked={question.answer.includes(option.id)}
                                                    id={`${fieldId}-${option.key}-correct`}
                                                    onCheckedChange={(checked) =>
                                                        updateQuestion(question.key, {
                                                            answer:
                                                                question.kind === "multiple_choice"
                                                                    ? checked
                                                                        ? [...question.answer, option.id]
                                                                        : question.answer.filter((id) => id !== option.id)
                                                                    : checked
                                                                      ? [option.id]
                                                                      : [],
                                                        })
                                                    }
                                                />
                                                <FieldLabel htmlFor={`${fieldId}-${option.key}-correct`}>正确答案</FieldLabel>
                                            </Field>
                                            <Button
                                                aria-label={`删除选项 ${option.id}`}
                                                className="min-h-11 min-w-11 justify-self-end"
                                                disabled={question.options.length <= 2}
                                                onClick={() => removeOption(question, option)}
                                                size="icon"
                                                type="button"
                                                variant="destructive">
                                                <Trash2 aria-hidden="true" />
                                            </Button>
                                        </FieldSet>
                                    ))}
                                    <Button
                                        className="min-h-11 w-fit"
                                        disabled={question.options.length >= 12}
                                        onClick={() => addOption(question)}
                                        type="button"
                                        variant="outline">
                                        <FilePlus2 aria-hidden="true" data-icon="inline-start" />
                                        添加选项
                                    </Button>
                                </div>
                            )}
                        </FieldSet>
                    </TabsContent>
                ))}
                {!questions.length ? (
                    <TabsContent className="text-sm text-muted-foreground" value="empty">
                        添加题目后可在此编辑。
                    </TabsContent>
                ) : null}
            </Tabs>
            <Button
                className="min-h-11 w-fit"
                disabled={questions.length >= 100}
                onClick={() => {
                    const next = newQuestion();
                    setQuestions((current) => [...current, next]);
                    setActiveQuestionKey(next.key);
                }}
                type="button"
                variant="outline">
                <FilePlus2 aria-hidden="true" data-icon="inline-start" />
                添加题目
            </Button>
            {error ? (
                <p className="text-sm text-destructive" role="alert">
                    {error}
                </p>
            ) : null}
            <input name="questions" type="hidden" value={JSON.stringify(serializeQuestions(questions))} />
        </FieldSet>
    );
}
