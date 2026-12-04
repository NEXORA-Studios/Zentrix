"use client";

type VersionOption = { id: string; title: string; courseTitle: string; versionNumber: number };
type LessonRule = { lessonId: string; slug: string; title: string; opensAt: string | null };
type TaskRule = { taskId: string; slug: string; title: string; availableFrom: string | null; dueAt: string | null };

// function notice(state: TeacherMutationState, t: (key: "common.saved" | "common.saveFailed") => string) {
//     if (state.status === "saved")
//         return (
//             <Alert role="status" aria-live="polite">
//                 <AlertDescription>{t("common.saved")}</AlertDescription>
//             </Alert>
//         );
//     if (state.status === "error")
//         return (
//             <Alert variant="destructive" role="alert">
//                 <AlertDescription>{t("common.saveFailed")}</AlertDescription>
//             </Alert>
//         );
//     return null;
// }

export function CreateOfferingForm({
    classId,
    timezone,
    versions,
}: {
    classId: string;
    timezone: string;
    versions: VersionOption[];
}) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = useTranslations();
    //     const [state, action, pending] = useActionState(createOfferingAction, {});
    //     return (
    //         <form action={action}>
    //             <FieldGroup className="grid gap-3 border-t border-border py-4 sm:grid-cols-[minmax(10rem,1fr)_minmax(12rem,1fr)_auto] sm:items-end">
    //                 <input name="classId" type="hidden" value={classId} />
    //                 <Field>
    //                     <FieldLabel htmlFor={`offering-name-${classId}`}>{t("classesPage.offeringName")}</FieldLabel>
    //                     <Input className="min-h-11" id={`offering-name-${classId}`} maxLength={180} name="name" required />
    //                 </Field>
    //                 <Field>
    //                     <FieldLabel htmlFor={`offering-version-${classId}`}>{t("classesPage.courseVersion")}</FieldLabel>
    //                     <NativeSelect
    //                         className="w-full [&>select]:min-h-11"
    //                         defaultValue=""
    //                         id={`offering-version-${classId}`}
    //                         name="versionId"
    //                         required>
    //                         <NativeSelectOption disabled value="">
    //                             {t("classesPage.courseVersion")}
    //                         </NativeSelectOption>
    //                         {versions.map((version) => (
    //                             <NativeSelectOption key={version.id} value={version.id}>
    //                                 {version.courseTitle} · {version.title} · v{version.versionNumber}
    //                             </NativeSelectOption>
    //                         ))}
    //                     </NativeSelect>
    //                 </Field>
    //                 <input name="timezone" type="hidden" value={timezone} />
    //                 <Button className="min-h-11" disabled={pending || versions.length === 0} type="submit">
    //                     {pending ? (
    //                         <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
    //                     ) : (
    //                         <Plus aria-hidden="true" data-icon="inline-start" />
    //                     )}
    //                     {pending ? t("common.saving") : t("classesPage.create")}
    //                 </Button>
    //                 <div className="sm:col-span-3">{notice(state, t)}</div>
    //             </FieldGroup>
    //         </form>
    //     );
    // ===== 原始 UI 实现结束 =====
}

// function dateParts(date: Date, timezone: string) {
//     const parts = new Intl.DateTimeFormat("en-US", {
//         timeZone: timezone,
//         year: "numeric",
//         month: "2-digit",
//         day: "2-digit",
//         hour: "2-digit",
//         minute: "2-digit",
//         hourCycle: "h23",
//     }).formatToParts(date);
//     return Object.fromEntries(parts.map((part) => [part.type, part.value]));
// }

// function toLocalInput(value: string | null, timezone: string) {
//     if (!value) return "";
//     const date = new Date(value);
//     if (Number.isNaN(date.getTime())) return "";
//     const parts = dateParts(date, timezone);
//     return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
// }

// function toUtcIso(value: string, timezone: string) {
//     if (!value) return null;
//     const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
//     if (!match) return null;
//     const [, year, month, day, hour, minute] = match;
//     const desiredUtc = Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute));
//     let candidate = desiredUtc;
//     for (let attempt = 0; attempt < 3; attempt += 1) {
//         const parts = dateParts(new Date(candidate), timezone);
//         const observedUtc = Date.UTC(
//             Number(parts.year),
//             Number(parts.month) - 1,
//             Number(parts.day),
//             Number(parts.hour),
//             Number(parts.minute)
//         );
//         const correction = desiredUtc - observedUtc;
//         candidate += correction;
//         if (correction === 0) break;
//     }
//     return new Date(candidate).toISOString();
// }

export function OfferingRulesForm({
    offeringId,
    lessons,
    tasks,
    timezone,
}: {
    offeringId: string;
    lessons: LessonRule[];
    tasks: TaskRule[];
    timezone: string;
}) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = useTranslations();
    //     const [state, action, pending] = useActionState(saveOfferingRulesAction, {});
    //     const [lessonValues, setLessonValues] = useState(() =>
    //         Object.fromEntries(lessons.map((lesson) => [lesson.lessonId, toLocalInput(lesson.opensAt, timezone)]))
    //     );
    //     const [taskValues, setTaskValues] = useState<Record<string, { open: string; due: string }>>(() =>
    //         Object.fromEntries(
    //             tasks.map((task) => [
    //                 task.taskId,
    //                 { open: toLocalInput(task.availableFrom, timezone), due: toLocalInput(task.dueAt, timezone) },
    //             ])
    //         )
    //     );
    //     const lessonRules = lessons.map((lesson) => ({
    //         lessonId: lesson.lessonId,
    //         openAt: toUtcIso(lessonValues[lesson.lessonId] ?? "", timezone),
    //     }));
    //     const taskRules = tasks.map((task) => ({
    //         taskId: task.taskId,
    //         availableFrom: toUtcIso(taskValues[task.taskId]?.open ?? "", timezone),
    //         dueAt: toUtcIso(taskValues[task.taskId]?.due ?? "", timezone),
    //     }));
    //
    //     return (
    //         <form action={action}>
    //             <FieldGroup className="flex flex-col gap-5 border-t border-border pt-4">
    //                 <input name="offeringId" type="hidden" value={offeringId} />
    //                 <input name="lessonRules" type="hidden" value={JSON.stringify(lessonRules)} />
    //                 <input name="taskRules" type="hidden" value={JSON.stringify(taskRules)} />
    //                 <p className="text-xs text-muted-foreground">
    //                     {t("classesPage.timezone")}: {timezone}
    //                 </p>
    //                 {lessons.length ? (
    //                     <FieldSet className="flex flex-col">
    //                         <FieldLegend className="mb-2 text-sm font-semibold">{t("coursesPage.lessons")}</FieldLegend>
    //                         {lessons.map((lesson) => (
    //                             <Field
    //                                 className="grid gap-2 border-t border-border py-3 text-sm sm:grid-cols-[minmax(10rem,1fr)_minmax(12rem,18rem)] sm:items-center"
    //                                 key={lesson.lessonId}>
    //                                 <div>
    //                                     {lesson.title}
    //                                     <span className="ml-2 text-xs text-muted-foreground">{lesson.slug}</span>
    //                                 </div>
    //                                 <Field>
    //                                     <FieldLabel htmlFor={`lesson-open-${lesson.lessonId}`}>
    //                                         {t("classesPage.openAt")}
    //                                     </FieldLabel>
    //                                     <Input
    //                                         className="min-h-10"
    //                                         id={`lesson-open-${lesson.lessonId}`}
    //                                         onChange={(event) =>
    //                                             setLessonValues((current) => ({
    //                                                 ...current,
    //                                                 [lesson.lessonId]: event.target.value,
    //                                             }))
    //                                         }
    //                                         type="datetime-local"
    //                                         value={lessonValues[lesson.lessonId] ?? ""}
    //                                     />
    //                                 </Field>
    //                             </Field>
    //                         ))}
    //                     </FieldSet>
    //                 ) : null}
    //                 {tasks.length ? (
    //                     <FieldSet className="flex flex-col">
    //                         <FieldLegend className="mb-2 text-sm font-semibold">{t("coursesPage.tasks")}</FieldLegend>
    //                         {tasks.map((task) => (
    //                             <div
    //                                 className="grid gap-3 border-t border-border py-3 sm:grid-cols-[minmax(10rem,1fr)_repeat(2,minmax(11rem,1fr))] sm:items-center"
    //                                 key={task.taskId}>
    //                                 <span className="text-sm">
    //                                     {task.title}
    //                                     <span className="ml-2 text-xs text-muted-foreground">{task.slug}</span>
    //                                 </span>
    //                                 <Field>
    //                                     <FieldLabel htmlFor={`task-open-${task.taskId}`}>{t("classesPage.openAt")}</FieldLabel>
    //                                     <Input
    //                                         className="min-h-10"
    //                                         id={`task-open-${task.taskId}`}
    //                                         onChange={(event) =>
    //                                             setTaskValues((current) => {
    //                                                 const previous = current[task.taskId] ?? { open: "", due: "" };
    //                                                 return { ...current, [task.taskId]: { ...previous, open: event.target.value } };
    //                                             })
    //                                         }
    //                                         type="datetime-local"
    //                                         value={taskValues[task.taskId]?.open ?? ""}
    //                                     />
    //                                 </Field>
    //                                 <Field>
    //                                     <FieldLabel htmlFor={`task-due-${task.taskId}`}>{t("classesPage.taskDue")}</FieldLabel>
    //                                     <Input
    //                                         className="min-h-10"
    //                                         id={`task-due-${task.taskId}`}
    //                                         onChange={(event) =>
    //                                             setTaskValues((current) => {
    //                                                 const previous = current[task.taskId] ?? { open: "", due: "" };
    //                                                 return { ...current, [task.taskId]: { ...previous, due: event.target.value } };
    //                                             })
    //                                         }
    //                                         type="datetime-local"
    //                                         value={taskValues[task.taskId]?.due ?? ""}
    //                                     />
    //                                 </Field>
    //                             </div>
    //                         ))}
    //                     </FieldSet>
    //                 ) : null}
    //                 <div className="flex flex-wrap items-center gap-3">
    //                     <Button variant="outline" className="min-h-11" disabled={pending} type="submit">
    //                         {pending ? (
    //                             <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
    //                         ) : (
    //                             <Save aria-hidden="true" data-icon="inline-start" />
    //                         )}
    //                         {pending ? t("common.saving") : t("classesPage.saveRules")}
    //                     </Button>
    //                     {notice(state, t)}
    //                 </div>
    //             </FieldGroup>
    //         </form>
    //     );
    // ===== 原始 UI 实现结束 =====
}
