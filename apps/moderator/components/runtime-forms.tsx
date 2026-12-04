"use client";

export function EnvironmentForm() {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = useTranslations();
    //     const [state, action, pending] = useActionState(saveEnvironmentAction, {} as { status?: "saved" | "error" });
    //     return (
    //         <form action={action}>
    //             <FieldGroup className="grid gap-3 border-y border-border py-4 sm:grid-cols-2">
    //                 <Field>
    //                     <FieldLabel htmlFor="environment-key">{t("runtime.environmentKey")}</FieldLabel>
    //                     <Input
    //                         className="min-h-11 font-mono"
    //                         id="environment-key"
    //                         maxLength={100}
    //                         name="environmentKey"
    //                         pattern="[a-z0-9._\-]{2,100}"
    //                         required
    //                     />
    //                 </Field>
    //                 <Field>
    //                     <FieldLabel htmlFor="environment-display-name">{t("runtime.displayName")}</FieldLabel>
    //                     <Input className="min-h-11" id="environment-display-name" maxLength={160} name="displayName" required />
    //                 </Field>
    //                 <Field>
    //                     <FieldLabel htmlFor="environment-category">{t("runtime.category")}</FieldLabel>
    //                     <NativeSelect className="w-full [&>select]:min-h-11" id="environment-category" name="category">
    //                         <NativeSelectOption value="python_basic">Python basic</NativeSelectOption>
    //                         <NativeSelectOption value="data_analysis">Data analysis</NativeSelectOption>
    //                     </NativeSelect>
    //                 </Field>
    //                 <Field>
    //                     <FieldLabel htmlFor="environment-python-version">{t("runtime.pythonVersion")}</FieldLabel>
    //                     <Input
    //                         className="min-h-11 font-mono"
    //                         id="environment-python-version"
    //                         maxLength={24}
    //                         name="pythonVersion"
    //                         placeholder="3.12.1"
    //                         required
    //                     />
    //                 </Field>
    //                 <Field className="sm:col-span-2">
    //                     <FieldLabel htmlFor="environment-image-digest">{t("runtime.imageDigest")}</FieldLabel>
    //                     <Input
    //                         className="min-h-11 font-mono"
    //                         id="environment-image-digest"
    //                         maxLength={80}
    //                         name="imageDigest"
    //                         placeholder="sha256:..."
    //                         required
    //                     />
    //                 </Field>
    //                 <Field className="sm:col-span-2">
    //                     <FieldLabel htmlFor="environment-dependency-lock">{t("runtime.dependencyLock")}</FieldLabel>
    //                     <Textarea
    //                         className="min-h-32 font-mono"
    //                         id="environment-dependency-lock"
    //                         maxLength={500000}
    //                         name="dependencyLock"
    //                         required
    //                     />
    //                 </Field>
    //                 {state.status === "error" ? (
    //                     <Alert variant="destructive" className="sm:col-span-2" role="alert">
    //                         <AlertDescription>{t("common.failed")}</AlertDescription>
    //                     </Alert>
    //                 ) : null}
    //                 {state.status === "saved" ? (
    //                     <Alert role="status" aria-live="polite" className="sm:col-span-2">
    //                         <AlertDescription>{t("common.saved")}</AlertDescription>
    //                     </Alert>
    //                 ) : null}
    //                 <Button className="min-h-11 w-fit sm:col-span-2" disabled={pending} type="submit">
    //                     {pending ? (
    //                         <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
    //                     ) : (
    //                         <Save aria-hidden="true" data-icon="inline-start" />
    //                     )}
    //                     {pending ? t("common.saving") : t("runtime.saveEnvironment")}
    //                 </Button>
    //             </FieldGroup>
    //         </form>
    //     );
    // ===== 原始 UI 实现结束 =====
}

export function RuntimeSettingForm() {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = useTranslations();
    //     const [state, action, pending] = useActionState(updateRuntimeSettingAction, {} as { status?: "saved" | "error" });
    //     return (
    //         <form action={action}>
    //             <FieldGroup className="grid gap-3 border-y border-border py-4 sm:grid-cols-2">
    //                 <Field>
    //                     <FieldLabel htmlFor="runtime-setting-key">{t("runtime.setting")}</FieldLabel>
    //                     <Input
    //                         className="min-h-11 font-mono"
    //                         id="runtime-setting-key"
    //                         maxLength={100}
    //                         name="settingKey"
    //                         pattern="[a-z0-9._\-]{2,100}"
    //                         required
    //                     />
    //                 </Field>
    //                 <Field>
    //                     <FieldLabel htmlFor="runtime-setting-reason">{t("runtime.reason")}</FieldLabel>
    //                     <Input className="min-h-11" id="runtime-setting-reason" maxLength={1000} name="reason" required />
    //                 </Field>
    //                 <Field className="sm:col-span-2">
    //                     <FieldLabel htmlFor="runtime-setting-value">{t("runtime.value")}</FieldLabel>
    //                     <Textarea
    //                         className="min-h-28 font-mono"
    //                         id="runtime-setting-value"
    //                         maxLength={32768}
    //                         name="settingValue"
    //                         placeholder={'{"value": 1}'}
    //                         required
    //                     />
    //                 </Field>
    //                 {state.status === "error" ? (
    //                     <Alert variant="destructive" className="sm:col-span-2" role="alert">
    //                         <AlertDescription>{t("common.failed")}</AlertDescription>
    //                     </Alert>
    //                 ) : null}
    //                 {state.status === "saved" ? (
    //                     <Alert role="status" aria-live="polite" className="sm:col-span-2">
    //                         <AlertDescription>{t("common.saved")}</AlertDescription>
    //                     </Alert>
    //                 ) : null}
    //                 <Button variant="outline" className="min-h-11 w-fit sm:col-span-2" disabled={pending} type="submit">
    //                     {pending ? (
    //                         <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
    //                     ) : (
    //                         <Save aria-hidden="true" data-icon="inline-start" />
    //                     )}
    //                     {pending ? t("common.saving") : t("runtime.updateSetting")}
    //                 </Button>
    //             </FieldGroup>
    //         </form>
    //     );
    // ===== 原始 UI 实现结束 =====
}
