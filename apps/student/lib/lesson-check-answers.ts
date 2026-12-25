import type { LessonCheckAnswers, LessonCheckQuestion } from "@zentrix/package-api_client/types";

export function objectiveOptions(question: LessonCheckQuestion) {
    return question.kind === "boolean"
        ? [
              { id: "true", label: question.options[0]?.label || "正确" },
              { id: "false", label: question.options[1]?.label || "错误" },
          ]
        : question.options;
}

export function objectiveAnswer(kind: LessonCheckQuestion["kind"], optionId: string) {
    return kind === "boolean" ? optionId === "true" : optionId;
}

export function isAnswered(answer: LessonCheckAnswers[string] | undefined) {
    return (
        typeof answer === "boolean" ||
        (Array.isArray(answer) ? answer.length > 0 : typeof answer === "string" && answer.trim().length > 0)
    );
}
