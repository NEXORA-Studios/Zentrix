"use client";

export function CreateClassForm({ timezones }: { timezones: string[] }) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = useTranslations();
    //     const [state, action, pending] = useActionState(createClassAction, {} as { status?: "saved" | "error" });
    //     return (
    //         <form action={action}>
    //             <FieldGroup className="grid gap-3 border-y border-border py-4 sm:grid-cols-[minmax(12rem,1fr)_minmax(12rem,18rem)_auto] sm:items-end">
    //                 <Field>
    //                     <FieldLabel htmlFor="class-name">{t("users.className")}</FieldLabel>
    //                     <Input className="min-h-11" id="class-name" maxLength={120} name="name" required />
    //                 </Field>
    //                 <Field>
    //                     <FieldLabel htmlFor="class-timezone">{t("users.timezone")}</FieldLabel>
    //                     <NativeSelect
    //                         className="w-full [&>select]:min-h-11"
    //                         defaultValue="Asia/Shanghai"
    //                         id="class-timezone"
    //                         name="timezone">
    //                         {timezones.map((zone) => (
    //                             <NativeSelectOption key={zone} value={zone}>
    //                                 {zone}
    //                             </NativeSelectOption>
    //                         ))}
    //                     </NativeSelect>
    //                 </Field>
    //                 <Button className="min-h-11" disabled={pending} type="submit">
    //                     {pending ? t("common.saving") : t("users.addClass")}
    //                 </Button>
    //                 {state.status === "error" ? (
    //                     <Alert variant="destructive" className="sm:col-span-3" role="alert">
    //                         <AlertDescription>{t("common.failed")}</AlertDescription>
    //                     </Alert>
    //                 ) : null}
    //                 {state.status === "saved" ? (
    //                     <Alert role="status" aria-live="polite" className="sm:col-span-3">
    //                         <AlertDescription>{t("common.saved")}</AlertDescription>
    //                     </Alert>
    //                 ) : null}
    //             </FieldGroup>
    //         </form>
    //     );
    // ===== 原始 UI 实现结束 =====
}
