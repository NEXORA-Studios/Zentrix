import assert from "node:assert/strict";
import test from "node:test";

import {
    newQuestion,
    serializeQuestions,
    serializeNotebook,
    toNotebookDraft,
    validateQuestions,
    validateRubric,
    validateTests,
    toTestDraft,
} from "../lib/course-config.ts";

test("IO editor preserves valid empty standard input and output", () => {
    const draft = toTestDraft({ mode: "io", tests: [{ visibility: "public", points: 1, input: "", expectedOutput: "" }] });
    assert.equal(validateTests(draft.mode, draft.tests), null);
});

test("pytest tests use valid visibility, positive points, and source code", () => {
    const draft = toTestDraft({ mode: "pytest", tests: [{ visibility: "hidden", points: 2, code: "assert answer == 42" }] });
    assert.equal(validateTests(draft.mode, draft.tests), null);
});

test("rubric requires distinct ids and a total of 100", () => {
    assert.equal(
        validateRubric([
            { key: "a", id: "correctness", label: "正确性", maxScore: "70" },
            { key: "b", id: "style", label: "代码风格", maxScore: "30" },
        ]),
        null
    );
    assert.notEqual(
        validateRubric([
            { key: "a", id: "same", label: "正确性", maxScore: "50" },
            { key: "b", id: "same", label: "代码风格", maxScore: "50" },
        ]),
        null
    );
});

test("notebook round trip maintains cell metadata and the editable flag", () => {
    const input = {
        cells: [
            {
                id: "task-prompt",
                cell_type: "code",
                metadata: { tags: ["zentrix:answer", "keep-tag"], custom: "keep" },
                source: "print(1)",
                outputs: [{ output_type: "stream" }],
                execution_count: 3,
            },
        ],
        metadata: { custom: "keep" },
        nbformat: 4,
        nbformat_minor: 5,
    };
    const draft = toNotebookDraft(input);
    draft.cells[0].editable = false;
    const result = serializeNotebook(draft);
    assert.deepEqual(result.metadata, input.metadata);
    assert.equal(result.cells[0].metadata.custom, "keep");
    assert.equal(result.cells[0].metadata.zentrix.editable, false);
    assert.deepEqual(result.cells[0].metadata.tags, ["keep-tag"]);
    assert.deepEqual(result.cells[0].outputs, []);
    assert.equal(result.cells[0].execution_count, null);
});

test("question tests enforce the 256 KiB limit per programming question", () => {
    const makePythonQuestion = (id, input) => {
        const question = newQuestion("python");
        question.key = id;
        question.prompt = `Question ${id}`;
        question.mode = "io";
        question.tests = [{ key: "test-1", visibility: "public", points: "1", input, expectedOutput: "", code: "" }];
        return question;
    };
    const first = makePythonQuestion("first", "x".repeat(180000));
    const second = makePythonQuestion("second", "y".repeat(180000));
    assert.equal(validateQuestions([first, second]), null);
    assert.notEqual(validateQuestions([makePythonQuestion("too-large", "x".repeat(270000))]), null);
});

test("boolean question labels survive serialization", () => {
    const question = newQuestion("boolean");
    question.prompt = "Question";
    question.options[0].label = "Yes";
    question.options[1].label = "No";
    const serialized = serializeQuestions([question])[0];
    assert.deepEqual(serialized.options, [
        { id: "true", label: "Yes" },
        { id: "false", label: "No" },
    ]);
});

test("assessment editor serializes boolean answers as booleans", () => {
    const question = newQuestion("boolean");
    question.prompt = "水的化学式是 H₂O 吗？";
    question.booleanAnswer = true;
    const serialized = serializeQuestions([question])[0];
    assert.equal(serialized.correctAnswer, true);
    assert.deepEqual(serialized.options, [
        { id: "true", label: "正确" },
        { id: "false", label: "错误" },
    ]);
    assert.equal(validateQuestions([question]), null);
});
