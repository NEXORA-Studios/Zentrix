"use client";

type Person = { user_id: string; username: string; display_name: string };

export function MembershipForm({
    classId,
    students,
    teachers,
    currentStudentIds,
    currentTeacherIds,
}: {
    classId: string;
    students: Person[];
    teachers: Person[];
    currentStudentIds: string[];
    currentTeacherIds: string[];
}) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = useTranslations();
    //     const [state, action, pending] = useActionState(setMembershipAction, {} as { status?: "saved" | "error" });
    //     const [assignState, assignAction, assignPending] = useActionState(
    //         setMembershipAction,
    //         {} as { status?: "saved" | "error" }
    //     );
    //     return (
    //         <div className="mt-4 grid gap-x-8 gap-y-6 xl:grid-cols-2">
    //             <section aria-labelledby={`students-${classId}`} className="min-w-0">
    //                 <h3 className="mb-2 text-sm font-semibold" id={`students-${classId}`}>
    //                     {t("users.assignStudent")}
    //                 </h3>
    //                 {currentStudentIds.map((userId) => {
    //                     const person = students.find((item) => item.user_id === userId);
    //                     if (!person) return null;
    //                     return (
    //                         <form
    //                             action={action}
    //                             className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-2"
    //                             key={userId}>
    //                             <input name="classId" type="hidden" value={classId} />
    //                             <input name="userId" type="hidden" value={userId} />
    //                             <input name="role" type="hidden" value="student" />
    //                             <input name="assign" type="hidden" value="false" />
    //                             <span className="text-sm">
    //                                 {person.display_name} <span className="text-muted-foreground">{person.username}</span>
    //                             </span>
    //                             <span className="flex items-center gap-2">
    //                                 <Input
    //                                     aria-label={t("users.reason")}
    //                                     className="min-h-9 w-32"
    //                                     maxLength={500}
    //                                     name="reason"
    //                                     placeholder={t("users.reason")}
    //                                     required
    //                                 />
    //                                 <Button variant="destructive" className="min-h-9" disabled={pending} type="submit">
    //                                     {t("users.remove")}
    //                                 </Button>
    //                             </span>
    //                         </form>
    //                     );
    //                 })}
    //                 <form action={assignAction}>
    //                     <FieldGroup className="mt-3 grid gap-2 border-t border-border pt-3 sm:grid-cols-[minmax(10rem,1fr)_minmax(8rem,1fr)_auto]">
    //                         <Field>
    //                             <FieldLabel className="sr-only" htmlFor={`student-select-${classId}`}>
    //                                 {t("users.assignStudent")}
    //                             </FieldLabel>
    //                             <NativeSelect
    //                                 className="w-full min-w-0 [&>select]:min-h-11"
    //                                 defaultValue=""
    //                                 id={`student-select-${classId}`}
    //                                 name="userId"
    //                                 required>
    //                                 <NativeSelectOption disabled value="">
    //                                     {t("users.assignStudent")}
    //                                 </NativeSelectOption>
    //                                 {students
    //                                     .filter((person) => !currentStudentIds.includes(person.user_id))
    //                                     .map((person) => (
    //                                         <NativeSelectOption key={person.user_id} value={person.user_id}>
    //                                             {person.display_name} · {person.username}
    //                                         </NativeSelectOption>
    //                                     ))}
    //                             </NativeSelect>
    //                         </Field>
    //                         <Field>
    //                             <FieldLabel className="sr-only" htmlFor={`student-reason-${classId}`}>
    //                                 {t("users.reason")}
    //                             </FieldLabel>
    //                             <Input
    //                                 aria-label={t("users.reason")}
    //                                 className="min-h-10 min-w-0"
    //                                 id={`student-reason-${classId}`}
    //                                 maxLength={500}
    //                                 name="reason"
    //                                 placeholder={t("users.reason")}
    //                                 required
    //                             />
    //                         </Field>
    //                         <Button variant="outline" className="min-h-10" disabled={assignPending} type="submit">
    //                             {t("users.assignStudent")}
    //                         </Button>
    //                     </FieldGroup>
    //                 </form>
    //                 {state.status === "error" || assignState.status === "error" ? (
    //                     <Alert variant="destructive" className="mt-2" role="alert">
    //                         <AlertDescription>{t("common.failed")}</AlertDescription>
    //                     </Alert>
    //                 ) : null}
    //             </section>
    //             <section aria-labelledby={`teachers-${classId}`} className="min-w-0">
    //                 <h3 className="mb-2 text-sm font-semibold" id={`teachers-${classId}`}>
    //                     {t("users.assignTeacher")}
    //                 </h3>
    //                 {currentTeacherIds.map((userId) => {
    //                     const person = teachers.find((item) => item.user_id === userId);
    //                     if (!person) return null;
    //                     return (
    //                         <form
    //                             action={action}
    //                             className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-2"
    //                             key={userId}>
    //                             <input name="classId" type="hidden" value={classId} />
    //                             <input name="userId" type="hidden" value={userId} />
    //                             <input name="role" type="hidden" value="teacher" />
    //                             <input name="assign" type="hidden" value="false" />
    //                             <span className="text-sm">
    //                                 {person.display_name} <span className="text-muted-foreground">{person.username}</span>
    //                             </span>
    //                             <span className="flex items-center gap-2">
    //                                 <Input
    //                                     aria-label={t("users.reason")}
    //                                     className="min-h-9 w-32"
    //                                     maxLength={500}
    //                                     name="reason"
    //                                     placeholder={t("users.reason")}
    //                                     required
    //                                 />
    //                                 <Button variant="destructive" className="min-h-9" disabled={pending} type="submit">
    //                                     {t("users.remove")}
    //                                 </Button>
    //                             </span>
    //                         </form>
    //                     );
    //                 })}
    //                 <form action={assignAction}>
    //                     <FieldGroup className="mt-3 grid gap-2 border-t border-border pt-3 sm:grid-cols-[minmax(10rem,1fr)_minmax(8rem,1fr)_auto]">
    //                         <Field>
    //                             <FieldLabel className="sr-only" htmlFor={`teacher-select-${classId}`}>
    //                                 {t("users.assignTeacher")}
    //                             </FieldLabel>
    //                             <NativeSelect
    //                                 className="w-full min-w-0 [&>select]:min-h-11"
    //                                 defaultValue=""
    //                                 id={`teacher-select-${classId}`}
    //                                 name="userId"
    //                                 required>
    //                                 <NativeSelectOption disabled value="">
    //                                     {t("users.assignTeacher")}
    //                                 </NativeSelectOption>
    //                                 {teachers
    //                                     .filter((person) => !currentTeacherIds.includes(person.user_id))
    //                                     .map((person) => (
    //                                         <NativeSelectOption key={person.user_id} value={person.user_id}>
    //                                             {person.display_name} · {person.username}
    //                                         </NativeSelectOption>
    //                                     ))}
    //                             </NativeSelect>
    //                         </Field>
    //                         <Field>
    //                             <FieldLabel className="sr-only" htmlFor={`teacher-reason-${classId}`}>
    //                                 {t("users.reason")}
    //                             </FieldLabel>
    //                             <Input
    //                                 aria-label={t("users.reason")}
    //                                 className="min-h-10 min-w-0"
    //                                 id={`teacher-reason-${classId}`}
    //                                 maxLength={500}
    //                                 name="reason"
    //                                 placeholder={t("users.reason")}
    //                                 required
    //                             />
    //                         </Field>
    //                         <Button variant="outline" className="min-h-10" disabled={assignPending} type="submit">
    //                             {t("users.assignTeacher")}
    //                         </Button>
    //                     </FieldGroup>
    //                 </form>
    //                 {state.status === "error" || assignState.status === "error" ? (
    //                     <Alert variant="destructive" className="mt-2" role="alert">
    //                         <AlertDescription>{t("common.failed")}</AlertDescription>
    //                     </Alert>
    //                 ) : null}
    //             </section>
    //         </div>
    //     );
    // ===== 原始 UI 实现结束 =====
}
