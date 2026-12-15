import assert from "node:assert/strict";
import test from "node:test";

import { isAnswered, objectiveAnswer, objectiveOptions } from "../lib/lesson-check-answers.ts";

const booleanQuestion = {
    id: "question-1",
    kind: "boolean",
    promptMarkdown: "The earth orbits the sun.",
    options: [
        { id: "legacy-yes", label: "Yes" },
        { id: "legacy-no", label: "No" },
    ],
    points: 1,
    position: 0,
};

test("boolean choice uses the ids expected by the database boolean answer", () => {
    assert.deepEqual(objectiveOptions(booleanQuestion), [
        { id: "true", label: "Yes" },
        { id: "false", label: "No" },
    ]);
    assert.equal(objectiveAnswer("boolean", "true"), true);
    assert.equal(objectiveAnswer("boolean", "false"), false);
    assert.equal(objectiveAnswer("single_choice", "yes"), "yes");
});

test("false is considered an answered boolean question", () => {
    assert.equal(isAnswered(false), true);
});
