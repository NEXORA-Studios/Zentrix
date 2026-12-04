"use client";

export function LoginForm() {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = useTranslations("login");
    //     const [state, action, pending] = useActionState(loginAction, {});
    //     const [passwordVisible, setPasswordVisible] = useState(false);
    //
    //     return (
    //         <form action={action}>
    //             <FieldGroup className="gap-5">
    //                 <Field>
    //                     <FieldLabel htmlFor="username">{t("username")}</FieldLabel>
    //                     <Input
    //                         autoCapitalize="none"
    //                         autoComplete="username"
    //                         className="min-h-11"
    //                         id="username"
    //                         maxLength={40}
    //                         name="username"
    //                         required
    //                         spellCheck={false}
    //                     />
    //                 </Field>
    //                 <Field>
    //                     <FieldLabel htmlFor="password">{t("password")}</FieldLabel>
    //                     <InputGroup className="min-h-11">
    //                         <InputGroupInput
    //                             autoComplete="current-password"
    //                             id="password"
    //                             maxLength={256}
    //                             name="password"
    //                             required
    //                             type={passwordVisible ? "text" : "password"}
    //                         />
    //                         <InputGroupAddon align="inline-end">
    //                             <InputGroupButton
    //                                 size="icon-sm"
    //                                 className="min-h-10 min-w-10"
    //                                 aria-label={passwordVisible ? t("hidePassword") : t("showPassword")}
    //                                 onClick={() => setPasswordVisible((value) => !value)}
    //                                 type="button">
    //                                 {passwordVisible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
    //                             </InputGroupButton>
    //                         </InputGroupAddon>
    //                     </InputGroup>
    //                 </Field>
    //                 {state.errorCode ? (
    //                     <Alert variant="destructive" role="alert">
    //                         <AlertDescription>{t(`errors.${state.errorCode}`)}</AlertDescription>
    //                     </Alert>
    //                 ) : null}
    //                 <Button className="min-h-11" disabled={pending} type="submit">
    //                     {pending ? (
    //                         <Spinner data-icon="inline-start" aria-hidden="true" className="motion-reduce:animate-none" />
    //                     ) : (
    //                         <LogIn data-icon="inline-start" aria-hidden="true" />
    //                     )}
    //                     {pending ? t("pending") : t("submit")}
    //                 </Button>
    //             </FieldGroup>
    //         </form>
    //     );
    // ===== 原始 UI 实现结束 =====
}
