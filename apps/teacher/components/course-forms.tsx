"use client";

// function FormNotice({ state }: { state: TeacherActionState }) {
//     // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
//     return <></>;
//     // ===== 以下为原始 UI 实现（整体注释） =====
//     //     const t = useTranslations();
//     //     if (state.error)
//     //         return (
//     //             <Alert variant="destructive" role="alert">
//     //                 <AlertDescription>{t("common.saveFailed")}</AlertDescription>
//     //             </Alert>
//     //         );
//     //     if (state.success)
//     //         return (
//     //             <Alert role="status" aria-live="polite">
//     //                 <AlertDescription>{t("coursesPage.success")}</AlertDescription>
//     //             </Alert>
//     //         );
//     //     return null;
//     // ===== 原始 UI 实现结束 =====
// }

export function CourseInfoForm({
    courseId,
    initial,
}: {
    courseId: string;
    initial: { title: string; slug: string; summary: string; versionTitle: string; description: string };
}) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = useTranslations();
    //     const [state, action, pending] = useActionState(saveCourseAction, {});
    //     const fieldId = useId();
    //     return (
    //         <form action={action}>
    //             <FieldGroup className="grid gap-4 sm:grid-cols-2">
    //                 <input name="courseId" type="hidden" value={courseId} />
    //                 <Field>
    //                     <FieldLabel htmlFor={`${fieldId}-title`}>{t("coursesPage.form.title")}</FieldLabel>
    //                     <Input
    //                         id={`${fieldId}-title`}
    //                         className="min-h-11"
    //                         defaultValue={initial.title}
    //                         maxLength={180}
    //                         name="title"
    //                         required
    //                     />
    //                 </Field>
    //                 <Field>
    //                     <FieldLabel htmlFor={`${fieldId}-slug`}>{t("coursesPage.form.slug")}</FieldLabel>
    //                     <Input
    //                         id={`${fieldId}-slug`}
    //                         className="min-h-11 font-mono"
    //                         defaultValue={initial.slug}
    //                         maxLength={100}
    //                         name="slug"
    //                         pattern="[a-z0-9\-]{2,100}"
    //                         required
    //                     />
    //                 </Field>
    //                 <Field className="sm:col-span-2">
    //                     <FieldLabel htmlFor={`${fieldId}-summary`}>{t("coursesPage.form.summary")}</FieldLabel>
    //                     <Textarea
    //                         id={`${fieldId}-summary`}
    //                         className="min-h-20"
    //                         defaultValue={initial.summary}
    //                         maxLength={4000}
    //                         name="summary"
    //                     />
    //                 </Field>
    //                 <Field>
    //                     <FieldLabel htmlFor={`${fieldId}-versionTitle`}>{t("coursesPage.form.versionTitle")}</FieldLabel>
    //                     <Input
    //                         id={`${fieldId}-versionTitle`}
    //                         className="min-h-11"
    //                         defaultValue={initial.versionTitle}
    //                         maxLength={180}
    //                         name="versionTitle"
    //                         required
    //                     />
    //                 </Field>
    //                 <Field className="sm:col-span-2">
    //                     <FieldLabel htmlFor={`${fieldId}-description`}>{t("coursesPage.form.description")}</FieldLabel>
    //                     <Textarea
    //                         id={`${fieldId}-description`}
    //                         className="min-h-28"
    //                         defaultValue={initial.description}
    //                         maxLength={10000}
    //                         name="description"
    //                     />
    //                 </Field>
    //                 <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
    //                     <Button className="min-h-11" disabled={pending} type="submit">
    //                         {pending ? (
    //                             <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
    //                         ) : (
    //                             <Save aria-hidden="true" data-icon="inline-start" />
    //                         )}
    //                         {pending ? t("common.saving") : t("coursesPage.form.save")}
    //                     </Button>
    //                     <FormNotice state={state} />
    //                 </div>
    //             </FieldGroup>
    //         </form>
    //     );
    // ===== 原始 UI 实现结束 =====
}

export function CourseVersionInfoForm({
    versionId,
    initial,
}: {
    versionId: string;
    initial: { title: string; description: string };
}) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = useTranslations();
    //     const [state, action, pending] = useActionState(saveCourseVersionAction, {});
    //     const fieldId = useId();
    //     return (
    //         <form action={action}>
    //             <FieldGroup className="grid gap-4 sm:grid-cols-2">
    //                 <input name="versionId" type="hidden" value={versionId} />
    //                 <Field>
    //                     <FieldLabel htmlFor={`${fieldId}-title`}>{t("coursesPage.versionForm.title")}</FieldLabel>
    //                     <Input
    //                         id={`${fieldId}-title`}
    //                         className="min-h-11"
    //                         defaultValue={initial.title}
    //                         maxLength={180}
    //                         name="title"
    //                         required
    //                     />
    //                 </Field>
    //                 <Field className="sm:col-span-2">
    //                     <FieldLabel htmlFor={`${fieldId}-description`}>{t("coursesPage.versionForm.description")}</FieldLabel>
    //                     <Textarea
    //                         id={`${fieldId}-description`}
    //                         className="min-h-28"
    //                         defaultValue={initial.description}
    //                         maxLength={10000}
    //                         name="description"
    //                     />
    //                 </Field>
    //                 <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
    //                     <Button className="min-h-11" disabled={pending} type="submit">
    //                         {pending ? (
    //                             <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
    //                         ) : (
    //                             <Save aria-hidden="true" data-icon="inline-start" />
    //                         )}
    //                         {pending ? t("common.saving") : t("coursesPage.versionForm.save")}
    //                     </Button>
    //                     <FormNotice state={state} />
    //                 </div>
    //             </FieldGroup>
    //         </form>
    //     );
    // ===== 原始 UI 实现结束 =====
}

export function CreateVersionForm({ courseId, initialTitle }: { courseId: string; initialTitle: string }) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = useTranslations();
    //     const [state, action, pending] = useActionState(createCourseVersionAction, {});
    //     const fieldId = useId();
    //     return (
    //         <form action={action}>
    //             <FieldGroup className="grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
    //                 <input name="courseId" type="hidden" value={courseId} />
    //                 <Field>
    //                     <FieldLabel htmlFor={`${fieldId}-title`}>{t("coursesPage.versionForm.title")}</FieldLabel>
    //                     <Input
    //                         id={`${fieldId}-title`}
    //                         className="min-h-11"
    //                         defaultValue={initialTitle}
    //                         maxLength={180}
    //                         name="title"
    //                         required
    //                     />
    //                 </Field>
    //                 <Field className="sm:col-span-2">
    //                     <FieldLabel htmlFor={`${fieldId}-description`}>{t("coursesPage.versionForm.description")}</FieldLabel>
    //                     <Textarea id={`${fieldId}-description`} className="min-h-20" maxLength={10000} name="description" />
    //                 </Field>
    //                 <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
    //                     <Button variant="outline" className="min-h-11" disabled={pending} type="submit">
    //                         {pending ? (
    //                             <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
    //                         ) : (
    //                             <Save aria-hidden="true" data-icon="inline-start" />
    //                         )}
    //                         {pending ? t("common.saving") : t("coursesPage.versionForm.start")}
    //                     </Button>
    //                     <FormNotice state={state} />
    //                 </div>
    //             </FieldGroup>
    //         </form>
    //     );
    // ===== 原始 UI 实现结束 =====
}

export function LessonForm({
    versionId,
    lesson,
    position,
}: {
    versionId: string;
    lesson?: {
        id: string;
        slug: string;
        title: string;
        content_markdown: string;
        position: number;
        required: boolean;
        available_from: string | null;
    };
    position: number;
}) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = useTranslations();
    //     const [state, action, pending] = useActionState(saveLessonAction, {});
    //     const fieldId = useId();
    //     return (
    //         <form action={action}>
    //             <FieldGroup className="flex flex-col gap-3 border-t border-border py-4">
    //                 <input name="versionId" type="hidden" value={versionId} />
    //                 <input name="lessonId" type="hidden" value={lesson?.id ?? ""} />
    //                 <div className="grid gap-3 sm:grid-cols-2">
    //                     <Field>
    //                         <FieldLabel htmlFor={`${fieldId}-title`}>{t("coursesPage.lessonForm.title")}</FieldLabel>
    //                         <Input
    //                             id={`${fieldId}-title`}
    //                             className="min-h-11"
    //                             defaultValue={lesson?.title ?? ""}
    //                             maxLength={180}
    //                             name="title"
    //                             required
    //                         />
    //                     </Field>
    //                     <Field>
    //                         <FieldLabel htmlFor={`${fieldId}-slug`}>{t("coursesPage.lessonForm.slug")}</FieldLabel>
    //                         <Input
    //                             id={`${fieldId}-slug`}
    //                             className="min-h-11 font-mono"
    //                             defaultValue={lesson?.slug ?? "lesson-1"}
    //                             maxLength={100}
    //                             name="slug"
    //                             pattern="[a-z0-9\-]{2,100}"
    //                             required
    //                         />
    //                     </Field>
    //                     <Field>
    //                         <FieldLabel htmlFor={`${fieldId}-position`}>{t("coursesPage.lessonForm.position")}</FieldLabel>
    //                         <Input
    //                             id={`${fieldId}-position`}
    //                             className="min-h-11"
    //                             defaultValue={lesson?.position ?? position}
    //                             min="0"
    //                             name="position"
    //                             type="number"
    //                         />
    //                     </Field>
    //                     <Field>
    //                         <FieldLabel htmlFor={`${fieldId}-availableFrom`}>
    //                             {t("coursesPage.lessonForm.availableFrom")}
    //                         </FieldLabel>
    //                         <Input
    //                             id={`${fieldId}-availableFrom`}
    //                             className="min-h-11"
    //                             defaultValue={lesson?.available_from?.slice(0, 16) ?? ""}
    //                             name="availableFrom"
    //                             type="datetime-local"
    //                         />
    //                     </Field>
    //                 </div>
    //                 <Field>
    //                     <FieldLabel htmlFor={`${fieldId}-content`}>{t("coursesPage.lessonForm.content")}</FieldLabel>
    //                     <Textarea
    //                         id={`${fieldId}-content`}
    //                         className="min-h-52 font-mono"
    //                         defaultValue={lesson?.content_markdown ?? ""}
    //                         maxLength={250000}
    //                         name="content"
    //                         required
    //                     />
    //                 </Field>
    //                 <FieldLabel className="flex min-h-11 items-center gap-3 text-sm">
    //                     <Checkbox defaultChecked={lesson?.required ?? true} name="required" value="on" />
    //                     {t("coursesPage.lessonForm.required")}
    //                 </FieldLabel>
    //                 <Collapsible className="border-t border-border pt-2">
    //                     <CollapsibleTrigger render={<Button variant="ghost" className="min-h-10" />}>
    //                         {t("coursesPage.lessonForm.preview")}
    //                     </CollapsibleTrigger>
    //                     <CollapsibleContent keepMounted>
    //                         <Card className="mt-2">
    //                             <CardContent>
    //                                 <MarkdownPreview source={lesson?.content_markdown ?? ""} />
    //                             </CardContent>
    //                         </Card>
    //                     </CollapsibleContent>
    //                 </Collapsible>
    //                 <div className="flex flex-wrap items-center gap-3">
    //                     <Button variant="outline" className="min-h-11" disabled={pending} type="submit">
    //                         {pending ? (
    //                             <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
    //                         ) : (
    //                             <Save aria-hidden="true" data-icon="inline-start" />
    //                         )}
    //                         {pending ? t("common.saving") : t("coursesPage.lessonForm.save")}
    //                     </Button>
    //                     <FormNotice state={state} />
    //                 </div>
    //             </FieldGroup>
    //         </form>
    //     );
    // ===== 原始 UI 实现结束 =====
}

export function LessonCheckForm({
    versionId,
    lessonId,
    check,
}: {
    versionId: string;
    lessonId: string;
    check?: {
        id: string;
        title: string;
        passing_score: number;
        questions: {
            id: string;
            kind: string;
            prompt_markdown: string;
            options: { id: string; label: string }[];
            points: number;
            position: number;
            correct_answer: unknown;
        }[];
    };
}) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = useTranslations();
    //     const [state, action, pending] = useActionState(saveLessonCheckAction, {});
    //     const fieldId = useId();
    //     const questions = check?.questions.map((question) => ({
    //         kind: question.kind,
    //         prompt: question.prompt_markdown,
    //         options: question.options,
    //         points: question.points,
    //         correctAnswer: question.correct_answer,
    //     })) ?? [
    //         {
    //             kind: "single_choice",
    //             prompt: "",
    //             options: [
    //                 { id: "a", label: "" },
    //                 { id: "b", label: "" },
    //             ],
    //             points: 1,
    //             correctAnswer: "a",
    //         },
    //     ];
    //     return (
    //         <form action={action}>
    //             <FieldGroup className="flex flex-col gap-3 border-t border-border py-4">
    //                 <input name="versionId" type="hidden" value={versionId} />
    //                 <input name="lessonId" type="hidden" value={lessonId} />
    //                 <Field>
    //                     <FieldLabel htmlFor={`${fieldId}-title`}>{t("coursesPage.checkForm.title")}</FieldLabel>
    //                     <Input
    //                         id={`${fieldId}-title`}
    //                         className="min-h-11"
    //                         defaultValue={check?.title ?? t("coursesPage.checkForm.template")}
    //                         maxLength={180}
    //                         name="title"
    //                         required
    //                     />
    //                 </Field>
    //                 <Field>
    //                     <FieldLabel htmlFor={`${fieldId}-passingScore`}>{t("coursesPage.checkForm.passingScore")}</FieldLabel>
    //                     <Input
    //                         id={`${fieldId}-passingScore`}
    //                         className="min-h-11 w-36"
    //                         defaultValue={check?.passing_score ?? 100}
    //                         max="100"
    //                         min="0"
    //                         name="passingScore"
    //                         step="0.01"
    //                         type="number"
    //                     />
    //                 </Field>
    //                 <Field>
    //                     <FieldLabel htmlFor={`${fieldId}-questions`}>{t("coursesPage.checkForm.template")}</FieldLabel>
    //                     <Textarea
    //                         id={`${fieldId}-questions`}
    //                         className="min-h-48 font-mono"
    //                         defaultValue={JSON.stringify(questions, null, 2)}
    //                         maxLength={32768}
    //                         name="questions"
    //                         required
    //                     />
    //                 </Field>
    //                 <div className="flex flex-wrap items-center gap-3">
    //                     <Button variant="outline" className="min-h-11" disabled={pending} type="submit">
    //                         {pending ? (
    //                             <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
    //                         ) : (
    //                             <Save aria-hidden="true" data-icon="inline-start" />
    //                         )}
    //                         {pending ? t("common.saving") : t("coursesPage.checkForm.save")}
    //                     </Button>
    //                     <FormNotice state={state} />
    //                 </div>
    //             </FieldGroup>
    //         </form>
    //     );
    // ===== 原始 UI 实现结束 =====
}

export function TaskForm({
    versionId,
    task,
    position,
}: {
    versionId: string;
    task?: {
        id: string;
        slug: string;
        title: string;
        instructions_markdown: string;
        required: boolean;
        position: number;
        environment_key: string | null;
        notebook_template: unknown;
        test_config: unknown;
        grading_rubric: unknown;
        available_from: string | null;
        due_at: string | null;
        auto_test_weight: number;
        manual_weight: number;
        passing_score: number;
        minimum_auto_score: number | null;
        minimum_manual_score: number | null;
    };
    position: number;
}) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = useTranslations();
    //     const [state, action, pending] = useActionState(saveTaskAction, {});
    //     const fieldId = useId();
    //     const template = task?.notebook_template ?? {
    //         cells: [
    //             {
    //                 id: "answer",
    //                 cell_type: "code",
    //                 metadata: { zentrix: { editable: true } },
    //                 source: "",
    //                 outputs: [],
    //                 execution_count: null,
    //             },
    //         ],
    //         metadata: {},
    //         nbformat: 4,
    //         nbformat_minor: 5,
    //     };
    //     const testConfig = task?.test_config ?? {
    //         mode: "io",
    //         tests: [{ visibility: "public", points: 100, input: "", expectedOutput: "" }],
    //     };
    //     const gradingRubric = task?.grading_rubric ?? {
    //         criteria: [
    //             { id: "correctness", label: "Correctness", max_score: 70 },
    //             { id: "quality", label: "Code quality", max_score: 30 },
    //         ],
    //     };
    //     return (
    //         <form action={action}>
    //             <FieldGroup className="flex flex-col gap-3 border-t border-border py-4">
    //                 <input name="versionId" type="hidden" value={versionId} />
    //                 <input name="taskId" type="hidden" value={task?.id ?? ""} />
    //                 <div className="grid gap-3 sm:grid-cols-2">
    //                     <Field>
    //                         <FieldLabel htmlFor={`${fieldId}-title`}>{t("coursesPage.taskForm.title")}</FieldLabel>
    //                         <Input
    //                             id={`${fieldId}-title`}
    //                             className="min-h-11"
    //                             defaultValue={task?.title ?? ""}
    //                             maxLength={180}
    //                             name="title"
    //                             required
    //                         />
    //                     </Field>
    //                     <Field>
    //                         <FieldLabel htmlFor={`${fieldId}-slug`}>{t("coursesPage.taskForm.slug")}</FieldLabel>
    //                         <Input
    //                             id={`${fieldId}-slug`}
    //                             className="min-h-11 font-mono"
    //                             defaultValue={task?.slug ?? "practice-1"}
    //                             maxLength={100}
    //                             name="slug"
    //                             pattern="[a-z0-9\-]{2,100}"
    //                             required
    //                         />
    //                     </Field>
    //                     <Field>
    //                         <FieldLabel htmlFor={`${fieldId}-position`}>{t("coursesPage.taskForm.position")}</FieldLabel>
    //                         <Input
    //                             id={`${fieldId}-position`}
    //                             className="min-h-11"
    //                             defaultValue={task?.position ?? position}
    //                             min="0"
    //                             name="position"
    //                             type="number"
    //                         />
    //                     </Field>
    //                     <Field>
    //                         <FieldLabel htmlFor={`${fieldId}-environmentKey`}>{t("coursesPage.taskForm.environment")}</FieldLabel>
    //                         <Input
    //                             id={`${fieldId}-environmentKey`}
    //                             className="min-h-11 font-mono"
    //                             defaultValue={task?.environment_key ?? "python-basic-pytest-v1"}
    //                             maxLength={100}
    //                             name="environmentKey"
    //                             required
    //                         />
    //                     </Field>
    //                     <Field>
    //                         <FieldLabel htmlFor={`${fieldId}-availableFrom`}>{t("coursesPage.taskForm.availableFrom")}</FieldLabel>
    //                         <Input
    //                             id={`${fieldId}-availableFrom`}
    //                             className="min-h-11"
    //                             defaultValue={task?.available_from?.slice(0, 16) ?? ""}
    //                             name="availableFrom"
    //                             type="datetime-local"
    //                         />
    //                     </Field>
    //                     <Field>
    //                         <FieldLabel htmlFor={`${fieldId}-dueAt`}>{t("coursesPage.taskForm.dueAt")}</FieldLabel>
    //                         <Input
    //                             id={`${fieldId}-dueAt`}
    //                             className="min-h-11"
    //                             defaultValue={task?.due_at?.slice(0, 16) ?? ""}
    //                             name="dueAt"
    //                             type="datetime-local"
    //                         />
    //                     </Field>
    //                     <Field>
    //                         <FieldLabel htmlFor={`${fieldId}-autoTestWeight`}>{t("coursesPage.taskForm.autoWeight")}</FieldLabel>
    //                         <Input
    //                             id={`${fieldId}-autoTestWeight`}
    //                             className="min-h-11"
    //                             defaultValue={task?.auto_test_weight ?? 50}
    //                             max="100"
    //                             min="0"
    //                             name="autoTestWeight"
    //                             step="1"
    //                             type="number"
    //                         />
    //                     </Field>
    //                     <Field>
    //                         <FieldLabel htmlFor={`${fieldId}-manualWeight`}>{t("coursesPage.taskForm.manualWeight")}</FieldLabel>
    //                         <Input
    //                             id={`${fieldId}-manualWeight`}
    //                             className="min-h-11"
    //                             defaultValue={task?.manual_weight ?? 50}
    //                             max="100"
    //                             min="0"
    //                             name="manualWeight"
    //                             step="1"
    //                             type="number"
    //                         />
    //                     </Field>
    //                     <Field>
    //                         <FieldLabel htmlFor={`${fieldId}-passingScore`}>{t("coursesPage.taskForm.passingScore")}</FieldLabel>
    //                         <Input
    //                             id={`${fieldId}-passingScore`}
    //                             className="min-h-11 w-36"
    //                             defaultValue={task?.passing_score ?? 60}
    //                             max="100"
    //                             min="0"
    //                             name="passingScore"
    //                             step="1"
    //                             type="number"
    //                         />
    //                     </Field>
    //                     <Field>
    //                         <FieldLabel htmlFor={`${fieldId}-minimumAutoScore`}>
    //                             {t("coursesPage.taskForm.minimumAutoScore")}
    //                         </FieldLabel>
    //                         <Input
    //                             id={`${fieldId}-minimumAutoScore`}
    //                             className="min-h-11 w-36"
    //                             defaultValue={task?.minimum_auto_score ?? ""}
    //                             max="100"
    //                             min="0"
    //                             name="minimumAutoScore"
    //                             step="1"
    //                             type="number"
    //                         />
    //                     </Field>
    //                     <Field>
    //                         <FieldLabel htmlFor={`${fieldId}-minimumManualScore`}>
    //                             {t("coursesPage.taskForm.minimumManualScore")}
    //                         </FieldLabel>
    //                         <Input
    //                             id={`${fieldId}-minimumManualScore`}
    //                             className="min-h-11 w-36"
    //                             defaultValue={task?.minimum_manual_score ?? ""}
    //                             max="100"
    //                             min="0"
    //                             name="minimumManualScore"
    //                             step="1"
    //                             type="number"
    //                         />
    //                     </Field>
    //                 </div>
    //                 <Field>
    //                     <FieldLabel htmlFor={`${fieldId}-instructions`}>{t("coursesPage.taskForm.instructions")}</FieldLabel>
    //                     <Textarea
    //                         id={`${fieldId}-instructions`}
    //                         className="min-h-32 font-mono"
    //                         defaultValue={task?.instructions_markdown ?? ""}
    //                         maxLength={100000}
    //                         name="instructions"
    //                     />
    //                 </Field>
    //                 <Collapsible className="border-t border-border pt-2">
    //                     <CollapsibleTrigger render={<Button variant="ghost" className="min-h-10" />}>
    //                         {t("coursesPage.taskForm.preview")}
    //                     </CollapsibleTrigger>
    //                     <CollapsibleContent keepMounted>
    //                         <Card className="mt-2">
    //                             <CardContent>
    //                                 <MarkdownPreview source={task?.instructions_markdown ?? ""} />
    //                             </CardContent>
    //                         </Card>
    //                     </CollapsibleContent>
    //                 </Collapsible>
    //                 <Field>
    //                     <FieldLabel htmlFor={`${fieldId}-template`}>{t("coursesPage.taskForm.template")}</FieldLabel>
    //                     <Textarea
    //                         id={`${fieldId}-template`}
    //                         className="min-h-48 font-mono"
    //                         defaultValue={JSON.stringify(template, null, 2)}
    //                         maxLength={32768}
    //                         name="template"
    //                         required
    //                     />
    //                 </Field>
    //                 <Field>
    //                     <FieldLabel htmlFor={`${fieldId}-testConfig`}>{t("coursesPage.taskForm.testConfig")}</FieldLabel>
    //                     <Textarea
    //                         id={`${fieldId}-testConfig`}
    //                         className="min-h-52 font-mono"
    //                         defaultValue={JSON.stringify(testConfig, null, 2)}
    //                         maxLength={262144}
    //                         name="testConfig"
    //                         required
    //                     />
    //                 </Field>
    //                 <Field>
    //                     <FieldLabel htmlFor={`${fieldId}-gradingRubric`}>{t("coursesPage.taskForm.rubric")}</FieldLabel>
    //                     <Textarea
    //                         id={`${fieldId}-gradingRubric`}
    //                         className="min-h-32 font-mono"
    //                         defaultValue={JSON.stringify(gradingRubric, null, 2)}
    //                         maxLength={32768}
    //                         name="gradingRubric"
    //                         required
    //                     />
    //                 </Field>
    //                 <FieldLabel className="flex min-h-11 items-center gap-3 text-sm">
    //                     <Checkbox defaultChecked={task?.required ?? true} name="required" value="on" />
    //                     {t("coursesPage.taskForm.required")}
    //                 </FieldLabel>
    //                 <div className="flex flex-wrap items-center gap-3">
    //                     <Button variant="outline" className="min-h-11" disabled={pending} type="submit">
    //                         {pending ? (
    //                             <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
    //                         ) : (
    //                             <Save aria-hidden="true" data-icon="inline-start" />
    //                         )}
    //                         {pending ? t("common.saving") : t("coursesPage.taskForm.save")}
    //                     </Button>
    //                     <FormNotice state={state} />
    //                 </div>
    //             </FieldGroup>
    //         </form>
    //     );
    // ===== 原始 UI 实现结束 =====
}

export function SubmitReviewForm({ courseId }: { courseId: string }) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = useTranslations();
    //     const [state, action, pending] = useActionState(submitCourseAction, {});
    //     return (
    //         <form action={action} className="flex flex-wrap items-center gap-3">
    //             <input name="courseId" type="hidden" value={courseId} />
    //             <Button className="min-h-11" disabled={pending} type="submit">
    //                 {pending ? t("common.saving") : t("coursesPage.submitReview")}
    //             </Button>
    //             <FormNotice state={state} />
    //         </form>
    //     );
    // ===== 原始 UI 实现结束 =====
}
