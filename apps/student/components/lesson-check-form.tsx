"use client";

type Question = {
    id: string;
    kind: "single_choice" | "multiple_choice" | "boolean";
    points: number;
    prompt: React.ReactNode;
    options: { id: string; label: string }[];
};

export function LessonCheckForm({
    offeringId,
    checkId,
    lessonPath,
    questions,
}: {
    offeringId: string;
    checkId: string;
    lessonPath: string;
    questions: Question[];
}) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = useTranslations("lesson");
    //     const [state, action, pending] = useActionState(submitCheckAction, {});
    //     const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
    //
    //     function toggleMultiple(questionId: string, optionId: string) {
    //         const selected = new Set(Array.isArray(answers[questionId]) ? answers[questionId] : []);
    //         if (selected.has(optionId)) selected.delete(optionId);
    //         else selected.add(optionId);
    //         setAnswers((current) => ({ ...current, [questionId]: [...selected] }));
    //     }
    //
    //     return (
    //         <form action={action}>
    //             <FieldGroup className="flex flex-col gap-6">
    //                 <input name="offeringId" type="hidden" value={offeringId} />
    //                 <input name="checkId" type="hidden" value={checkId} />
    //                 <input name="lessonPath" type="hidden" value={lessonPath} />
    //                 <input name="answers" type="hidden" value={JSON.stringify(answers)} />
    //                 <FieldSet className="flex flex-col gap-6">
    //                     <FieldLegend className="sr-only">{t("submitAnswers")}</FieldLegend>
    //                     {questions.map((question, index) => (
    //                         <div className="flex flex-col gap-3" key={question.id}>
    //                             <div className="flex items-start justify-between gap-3">
    //                                 <div className="flex min-w-0 gap-2 font-medium">
    //                                     <span className="shrink-0 text-muted-foreground tabular-nums">{index + 1}.</span>
    //                                     <span id={`question-${question.id}`}>{question.prompt}</span>
    //                                 </div>
    //                                 <span className="shrink-0 text-xs text-muted-foreground">{question.points}</span>
    //                             </div>
    //                             {question.kind === "multiple_choice" ? (
    //                                 <div className="grid gap-2 pl-6" role="group" aria-labelledby={`question-${question.id}`}>
    //                                     {question.options.map((option) => {
    //                                         const selected = answers[question.id];
    //                                         const id = `option-${question.id}-${option.id}`;
    //                                         return (
    //                                             <FieldLabel key={option.id} htmlFor={id} className="min-h-11 px-3">
    //                                                 <Checkbox
    //                                                     id={id}
    //                                                     checked={Array.isArray(selected) && selected.includes(option.id)}
    //                                                     onCheckedChange={() => toggleMultiple(question.id, option.id)}
    //                                                 />
    //                                                 {option.label}
    //                                             </FieldLabel>
    //                                         );
    //                                     })}
    //                                 </div>
    //                             ) : (
    //                                 <RadioGroup
    //                                     aria-labelledby={`question-${question.id}`}
    //                                     value={String(answers[question.id] ?? "")}
    //                                     onValueChange={(value) => setAnswers((current) => ({ ...current, [question.id]: value }))}
    //                                     className="pl-6">
    //                                     {question.options.map((option) => {
    //                                         const id = `option-${question.id}-${option.id}`;
    //                                         return (
    //                                             <FieldLabel key={option.id} htmlFor={id} className="min-h-11 px-3">
    //                                                 <RadioGroupItem id={id} value={option.id} />
    //                                                 {option.label}
    //                                             </FieldLabel>
    //                                         );
    //                                     })}
    //                                 </RadioGroup>
    //                             )}
    //                         </div>
    //                     ))}
    //                 </FieldSet>
    //                 {state.error ? (
    //                     <Alert variant="destructive" role="alert">
    //                         <AlertDescription>{t("checkError")}</AlertDescription>
    //                     </Alert>
    //                 ) : null}
    //                 {state.result ? (
    //                     <Alert role="status" aria-live="polite">
    //                         <AlertDescription>
    //                             <span className="font-semibold">
    //                                 {t("score")}: {state.result.score}%
    //                             </span>
    //                             <span className="ml-2">{state.result.passed ? t("passed") : t("retry")}</span>
    //                         </AlertDescription>
    //                     </Alert>
    //                 ) : null}
    //                 <Button className="min-h-11 w-fit" disabled={pending} type="submit">
    //                     {pending ? (
    //                         <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
    //                     ) : null}
    //                     {pending ? t("checking") : t("submitAnswers")}
    //                 </Button>
    //             </FieldGroup>
    //         </form>
    //     );
    // ===== 原始 UI 实现结束 =====
}
