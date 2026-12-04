"use client";

export function ChangePasswordForm() {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = useTranslations();
    //     const [state, action, pending] = useActionState(
    //         changePasswordAction,
    //         {} as { errorCode?: "mismatch" | "invalid" | "failed" }
    //     );
    //     return (
    //         <form action={action}>
    //             <FieldGroup className="flex flex-col gap-5">
    //                 <Field>
    //                     <FieldLabel htmlFor="new-password">{t("changePassword.newPassword")}</FieldLabel>
    //                     <Input
    //                         autoComplete="new-password"
    //                         className="min-h-11"
    //                         id="new-password"
    //                         maxLength={256}
    //                         minLength={8}
    //                         name="password"
    //                         required
    //                         type="password"
    //                     />
    //                 </Field>
    //                 <Field>
    //                     <FieldLabel htmlFor="confirm-password">{t("changePassword.confirmPassword")}</FieldLabel>
    //                     <Input
    //                         autoComplete="new-password"
    //                         className="min-h-11"
    //                         id="confirm-password"
    //                         maxLength={256}
    //                         minLength={8}
    //                         name="confirmation"
    //                         required
    //                         type="password"
    //                     />
    //                 </Field>
    //                 {state.errorCode ? (
    //                     <Alert variant="destructive" role="alert">
    //                         <AlertDescription>{t(`changePassword.errors.${state.errorCode}`)}</AlertDescription>
    //                     </Alert>
    //                 ) : null}
    //                 <Button className="min-h-11" disabled={pending} type="submit">
    //                     {pending ? (
    //                         <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
    //                     ) : (
    //                         <Save aria-hidden="true" data-icon="inline-start" />
    //                     )}
    //                     {pending ? t("changePassword.pending") : t("changePassword.submit")}
    //                 </Button>
    //             </FieldGroup>
    //         </form>
    //     );
    // ===== 原始 UI 实现结束 =====
}
