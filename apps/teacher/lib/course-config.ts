import type { TeacherLesson } from "@zentrix/package-api_client/types";

export type TestMode = "io" | "pytest";
export type TestVisibility = "public" | "hidden";
export type TestCaseValue =
    | { visibility: TestVisibility; points: number; input: string; expectedOutput: string }
    | { visibility: TestVisibility; points: number; code: string };
export type TestConfigValue = { mode: TestMode; tests: TestCaseValue[] };

export type TestCaseDraft = {
    key: string;
    visibility: TestVisibility;
    points: string;
    input: string;
    expectedOutput: string;
    code: string;
};

export function makeKey() {
    return globalThis.crypto?.randomUUID?.() ?? `item-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function toTestDraft(value?: unknown): { mode: TestMode; tests: TestCaseDraft[] } {
    const config = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
    const mode: TestMode = config.mode === "io" ? "io" : "pytest";
    const tests = Array.isArray(config.tests) ? config.tests : [];
    return {
        mode,
        tests: tests.map((test, index) => {
            const item = test && typeof test === "object" ? (test as Record<string, unknown>) : {};
            return {
                key: `test-${index}`,
                visibility: item.visibility === "public" ? "public" : "hidden",
                points: String(item.points ?? 1),
                input: String(item.input ?? ""),
                expectedOutput: String(item.expectedOutput ?? ""),
                code: String(item.code ?? ""),
            };
        }),
    };
}

export function serializeTests(mode: TestMode, tests: TestCaseDraft[]): TestConfigValue {
    return {
        mode,
        tests: tests.map((test) =>
            mode === "io"
                ? {
                      visibility: test.visibility,
                      points: Number(test.points),
                      input: test.input,
                      expectedOutput: test.expectedOutput,
                  }
                : { visibility: test.visibility, points: Number(test.points), code: test.code }
        ),
    };
}

export function validateTests(mode: TestMode, tests: TestCaseDraft[], maxBytes = 1048576) {
    if (tests.length < 1 || tests.length > 100) return "每组测试需要 1–100 个用例。";
    if (tests.some((test) => !Number.isFinite(Number(test.points)) || Number(test.points) <= 0))
        return "每个用例的分值必须大于 0。";
    if (mode === "pytest" && tests.some((test) => !test.code.trim() || test.code.length > 100000))
        return "pytest 用例不能为空，且每段代码不能超过 100,000 个字符。";
    if (new TextEncoder().encode(JSON.stringify(serializeTests(mode, tests))).byteLength > maxBytes)
        return `自动测试配置超过 ${maxBytes / 1024} KiB。`;
    return null;
}

export type RubricCriterionValue = { id: string; label: string; max_score: number };
export type RubricValue = { criteria: RubricCriterionValue[] };
export type RubricDraft = { key: string; id: string; label: string; maxScore: string };

export function toRubricDraft(value?: unknown): RubricDraft[] {
    const rubric = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
    const criteria = Array.isArray(rubric.criteria) ? rubric.criteria : [];
    return criteria.map((criterion, index) => {
        const item = criterion && typeof criterion === "object" ? (criterion as Record<string, unknown>) : {};
        return {
            key: `criterion-${index}`,
            id: String(item.id ?? ""),
            label: String(item.label ?? ""),
            maxScore: String(item.max_score ?? ""),
        };
    });
}

export function serializeRubric(criteria: RubricDraft[]): RubricValue {
    return { criteria: criteria.map(({ id, label, maxScore }) => ({ id, label, max_score: Number(maxScore) })) };
}

export function validateRubric(criteria: RubricDraft[]) {
    if (criteria.length < 1 || criteria.length > 20) return "评分量规需要 1–20 个评分项。";
    if (
        criteria.some(
            (criterion) => !/^[a-z0-9_-]{2,60}$/.test(criterion.id) || !criterion.label.trim() || criterion.label.length > 120
        )
    )
        return "每项需填写 2–60 位小写字母、数字、下划线或短横线 ID，以及不超过 120 字的名称。";
    if (new Set(criteria.map((criterion) => criterion.id)).size !== criteria.length) return "评分项 ID 不能重复。";
    if (criteria.some((criterion) => !Number.isFinite(Number(criterion.maxScore)) || Number(criterion.maxScore) <= 0))
        return "每项分值必须大于 0。";
    if (Math.abs(criteria.reduce((sum, criterion) => sum + Number(criterion.maxScore || 0), 0) - 100) > 1e-10)
        return "所有评分项分值之和必须为 100。";
    if (new TextEncoder().encode(JSON.stringify(serializeRubric(criteria))).byteLength > 32768)
        return "评分量规配置超过 32 KiB。";
    return null;
}

export type NotebookCellDraft = {
    key: string;
    id: string;
    cellType: "code" | "markdown";
    source: string;
    editable: boolean;
    base: Record<string, unknown>;
};
export type NotebookDraft = { cells: NotebookCellDraft[]; base: Record<string, unknown> };

export function isRecord(value: unknown): value is Record<string, unknown> {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function notebookSource(source: unknown) {
    if (typeof source === "string") return source;
    return Array.isArray(source) && source.every((line) => typeof line === "string") ? source.join("") : "";
}

export function toNotebookDraft(value?: unknown): NotebookDraft {
    const notebook = isRecord(value) ? value : {};
    const cells =
        Array.isArray(notebook.cells) && notebook.cells.length
            ? notebook.cells
            : [
                  {
                      id: "answer-1",
                      cell_type: "code",
                      metadata: { zentrix: { editable: true } },
                      source: "",
                  },
              ];
    return {
        base: notebook,
        cells: cells.flatMap((cell, index) => {
            if (!isRecord(cell) || (cell.cell_type !== "code" && cell.cell_type !== "markdown")) return [];
            const metadata = isRecord(cell.metadata) ? cell.metadata : {};
            const zentrix = isRecord(metadata.zentrix) ? metadata.zentrix : {};
            const tags = Array.isArray(metadata.tags) ? metadata.tags : [];
            return [
                {
                    key: `cell-${index}`,
                    id: typeof cell.id === "string" ? cell.id : `cell-${index + 1}`,
                    cellType: cell.cell_type,
                    source: notebookSource(cell.source),
                    editable: zentrix.editable === true || tags.includes("zentrix:answer"),
                    base: cell,
                },
            ];
        }),
    };
}

export function serializeNotebook(draft: NotebookDraft) {
    return {
        ...draft.base,
        cells: draft.cells.map((cell) => {
            const metadata = isRecord(cell.base.metadata) ? cell.base.metadata : {};
            const originalZentrix = isRecord(metadata.zentrix) ? metadata.zentrix : {};
            const nextMetadata = {
                ...metadata,
                ...(Array.isArray(metadata.tags) ? { tags: metadata.tags.filter((tag) => tag !== "zentrix:answer") } : {}),
                zentrix: { ...originalZentrix, editable: cell.editable },
            };
            const base = { ...cell.base };
            if (cell.cellType === "code") {
                return {
                    ...base,
                    id: cell.id,
                    cell_type: cell.cellType,
                    metadata: nextMetadata,
                    source: cell.source,
                    outputs: [],
                    execution_count: null,
                };
            }
            const { outputs: _outputs, execution_count: _executionCount, ...markdownBase } = base;
            return { ...markdownBase, id: cell.id, cell_type: cell.cellType, metadata: nextMetadata, source: cell.source };
        }),
        metadata: isRecord(draft.base.metadata)
            ? draft.base.metadata
            : { kernelspec: { display_name: "Python 3", language: "python", name: "python3" } },
        nbformat: typeof draft.base.nbformat === "number" ? draft.base.nbformat : 4,
        nbformat_minor: typeof draft.base.nbformat_minor === "number" ? draft.base.nbformat_minor : 5,
    };
}

export function validateNotebook(draft: NotebookDraft) {
    if (draft.cells.length < 1 || draft.cells.length > 100) return "Notebook 模板需要 1–100 个单元。";
    if (draft.cells.some((cell) => !/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(cell.id)))
        return "单元 ID 需为 1–80 位字母、数字、下划线或短横线，且以字母或数字开头。";
    if (new Set(draft.cells.map((cell) => cell.id)).size !== draft.cells.length) return "单元 ID 不能重复。";
    if (new TextEncoder().encode(JSON.stringify(serializeNotebook(draft))).byteLength > 10485760)
        return "Notebook 模板超过 10 MiB。";
    return null;
}

export type AssessmentKind = "single_choice" | "multiple_choice" | "boolean" | "python";
export type ChoiceDraft = { key: string; id: string; label: string };
export type QuestionDraft = {
    key: string;
    kind: AssessmentKind;
    prompt: string;
    points: string;
    options: ChoiceDraft[];
    answer: string[];
    booleanAnswer: boolean;
    mode: TestMode;
    tests: TestCaseDraft[];
};

export function toQuestionDrafts(questions: NonNullable<TeacherLesson["check"]>["questions"]): QuestionDraft[] {
    return questions.map((question) => {
        const kind: AssessmentKind = ["single_choice", "multiple_choice", "boolean", "python"].includes(question.kind)
            ? (question.kind as AssessmentKind)
            : "single_choice";
        const options = question.options.map((option, index) => ({
            key: `${question.id}-option-${index}`,
            id: option.id,
            label: option.label,
        }));
        const answer = Array.isArray(question.correctAnswer)
            ? question.correctAnswer.filter((item): item is string => typeof item === "string")
            : typeof question.correctAnswer === "string"
              ? [question.correctAnswer]
              : [];
        const test = toTestDraft(question.testConfig);
        return {
            key: question.id || makeKey(),
            kind,
            prompt: question.promptMarkdown,
            points: String(question.points),
            options,
            answer,
            booleanAnswer: question.correctAnswer === true,
            mode: test.mode,
            tests: test.tests,
        };
    });
}

export function newQuestion(kind: AssessmentKind = "single_choice"): QuestionDraft {
    return {
        key: makeKey(),
        kind,
        prompt: "",
        points: "1",
        options:
            kind === "boolean"
                ? [
                      { key: makeKey(), id: "true", label: "正确" },
                      { key: makeKey(), id: "false", label: "错误" },
                  ]
                : kind === "python"
                  ? []
                  : [
                        { key: makeKey(), id: "option-a", label: "" },
                        { key: makeKey(), id: "option-b", label: "" },
                    ],
        answer: [],
        booleanAnswer: true,
        mode: "pytest",
        tests: [],
    };
}

export function serializeQuestions(questions: QuestionDraft[]) {
    return questions.map((question) => ({
        kind: question.kind,
        prompt: question.prompt,
        points: Number(question.points),
        options:
            question.kind === "python"
                ? []
                : question.kind === "boolean"
                  ? [
                        { id: "true", label: question.options[0]?.label || "正确" },
                        { id: "false", label: question.options[1]?.label || "错误" },
                    ]
                  : question.options.map(({ id, label }) => ({ id, label })),
        ...(question.kind === "python"
            ? { testConfig: serializeTests(question.mode, question.tests) }
            : {
                  correctAnswer:
                      question.kind === "boolean"
                          ? question.booleanAnswer
                          : question.kind === "multiple_choice"
                            ? question.answer
                            : (question.answer[0] ?? ""),
              }),
    }));
}

export function validateQuestions(questions: QuestionDraft[]) {
    if (questions.length < 1 || questions.length > 100) return "章节检测需要 1–100 道题目。";
    for (let index = 0; index < questions.length; index += 1) {
        const question = questions[index]!;
        if (!question.prompt.trim() || question.prompt.length > 10000)
            return `第 ${index + 1} 题题干不能为空且不能超过 10,000 字。`;
        if (!Number.isFinite(Number(question.points)) || Number(question.points) <= 0)
            return `第 ${index + 1} 题分值必须大于 0。`;
        if (question.kind === "python") {
            const error = validateTests(question.mode, question.tests, 262144);
            if (error) return `第 ${index + 1} 题：${error}`;
        } else if (question.kind === "boolean") {
            if (question.options.length !== 2 || question.options.some((option) => !option.label.trim()))
                return `第 ${index + 1} 道判断题需要填写两种选项文字。`;
        } else {
            if (question.options.length < 2 || question.options.length > 12) return `第 ${index + 1} 题需要 2–12 个选项。`;
            if (
                question.options.some((option) => !option.id.trim() || !option.label.trim()) ||
                new Set(question.options.map((option) => option.id)).size !== question.options.length
            )
                return `第 ${index + 1} 题的选项 ID 和内容必须填写，且 ID 不能重复。`;
            if (
                question.kind === "single_choice" &&
                (!question.answer[0] || !question.options.some((option) => option.id === question.answer[0]))
            )
                return `第 ${index + 1} 题请选择正确答案。`;
            if (
                question.kind === "multiple_choice" &&
                (!question.answer.length || question.answer.some((id) => !question.options.some((option) => option.id === id)))
            )
                return `第 ${index + 1} 题至少需要一个正确选项。`;
        }
    }
    return null;
}
