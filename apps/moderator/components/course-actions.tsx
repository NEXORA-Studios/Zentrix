"use client";

export function ReviewCourseForm({ versionId }: { versionId: string }) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = useTranslations();
    //     const [state, action, pending] = useActionState(reviewCourseAction, {} as { status?: "saved" | "error" });
    //     return (
    //         <form action={action}>
    //             <FieldGroup className="flex flex-col gap-3 border-t border-border pt-4">
    //                 <Field>
    //                     <FieldLabel htmlFor={`review-reason-${versionId}`}>{t("courses.reason")}</FieldLabel>
    //                     <Textarea className="min-h-20" id={`review-reason-${versionId}`} maxLength={1000} name="reason" />
    //                 </Field>
    //                 {state.status === "error" ? (
    //                     <Alert variant="destructive" role="alert">
    //                         <AlertDescription>{t("common.failed")}</AlertDescription>
    //                     </Alert>
    //                 ) : null}
    //                 {state.status === "saved" ? (
    //                     <Alert role="status" aria-live="polite">
    //                         <AlertDescription>{t("common.saved")}</AlertDescription>
    //                     </Alert>
    //                 ) : null}
    //                 <div className="flex flex-wrap gap-3">
    //                     <Button className="min-h-11" disabled={pending} name="action" type="submit" value="approve">
    //                         {pending ? t("common.saving") : t("courses.approve")}
    //                     </Button>
    //                     <Button
    //                         variant="destructive"
    //                         className="min-h-11"
    //                         disabled={pending}
    //                         name="action"
    //                         type="submit"
    //                         value="return">
    //                         {t("courses.return")}
    //                     </Button>
    //                 </div>
    //             </FieldGroup>
    //         </form>
    //     );
    // ===== 原始 UI 实现结束 =====
}

export function CourseStatusForm({ courseId, currentStatus }: { courseId: string; currentStatus: string }) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = useTranslations();
    //     const [state, action, pending] = useActionState(setCourseStatusAction, {} as { status?: "saved" | "error" });
    //     const nextStatus = currentStatus === "withdrawn" ? "published" : "withdrawn";
    //     return (
    //         <Collapsible className="max-w-xl border-t border-border pt-4">
    //             <CollapsibleTrigger render={<Button variant="ghost" className="min-h-10" />}>
    //                 {nextStatus === "withdrawn" ? t("courses.withdraw") : t("courses.republish")}
    //             </CollapsibleTrigger>
    //             <CollapsibleContent keepMounted>
    //                 <form action={action}>
    //                     <FieldGroup className="mt-3 flex flex-col gap-3 border-l-2 border-border pl-4">
    //                         <input name="courseId" type="hidden" value={courseId} />
    //                         <input name="status" type="hidden" value={nextStatus} />
    //                         <Field>
    //                             <FieldLabel htmlFor={`course-status-reason-${courseId}`}>{t("courses.reason")}</FieldLabel>
    //                             <Textarea
    //                                 className="min-h-16"
    //                                 id={`course-status-reason-${courseId}`}
    //                                 maxLength={1000}
    //                                 name="reason"
    //                                 required
    //                             />
    //                         </Field>
    //                         {state.status === "error" ? (
    //                             <Alert variant="destructive" role="alert">
    //                                 <AlertDescription>{t("common.failed")}</AlertDescription>
    //                             </Alert>
    //                         ) : null}
    //                         <Button variant="outline" className="min-h-10 w-fit" disabled={pending} type="submit">
    //                             {pending
    //                                 ? t("common.saving")
    //                                 : nextStatus === "withdrawn"
    //                                   ? t("courses.withdraw")
    //                                   : t("courses.republish")}
    //                         </Button>
    //                     </FieldGroup>
    //                 </form>
    //             </CollapsibleContent>
    //         </Collapsible>
    //     );
    // ===== 原始 UI 实现结束 =====
}

export function OfferingStatusForm({ offeringId, currentStatus }: { offeringId: string; currentStatus: string }) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = useTranslations();
    //     const [state, action, pending] = useActionState(setOfferingStatusAction, {} as { status?: "saved" | "error" });
    //     const nextStatus = currentStatus === "disabled" ? "active" : "disabled";
    //     return (
    //         <Collapsible className="max-w-xl border-t border-border pt-3">
    //             <CollapsibleTrigger render={<Button variant="destructive" className="min-h-10" />}>
    //                 {nextStatus === "disabled" ? t("courses.disableOffering") : t("courses.restoreOffering")}
    //             </CollapsibleTrigger>
    //             <CollapsibleContent keepMounted>
    //                 <form action={action}>
    //                     <FieldGroup className="mt-3 flex flex-col gap-3 border-l-2 border-border pl-4">
    //                         <input name="offeringId" type="hidden" value={offeringId} />
    //                         <input name="status" type="hidden" value={nextStatus} />
    //                         <Field>
    //                             <FieldLabel htmlFor={`offering-status-reason-${offeringId}`}>{t("courses.reason")}</FieldLabel>
    //                             <Textarea
    //                                 className="min-h-16"
    //                                 id={`offering-status-reason-${offeringId}`}
    //                                 maxLength={1000}
    //                                 name="reason"
    //                                 required
    //                             />
    //                         </Field>
    //                         {state.status === "error" ? (
    //                             <Alert variant="destructive" role="alert">
    //                                 <AlertDescription>{t("common.failed")}</AlertDescription>
    //                             </Alert>
    //                         ) : null}
    //                         <Button variant="outline" className="min-h-10 w-fit" disabled={pending} type="submit">
    //                             {pending
    //                                 ? t("common.saving")
    //                                 : nextStatus === "disabled"
    //                                   ? t("courses.disableOffering")
    //                                   : t("courses.restoreOffering")}
    //                         </Button>
    //                     </FieldGroup>
    //                 </form>
    //             </CollapsibleContent>
    //         </Collapsible>
    //     );
    // ===== 原始 UI 实现结束 =====
}
