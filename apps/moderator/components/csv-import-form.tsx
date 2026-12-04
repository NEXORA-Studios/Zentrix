"use client";

export function CsvImportForm() {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = useTranslations();
    //     const messages = useMessages();
    //     const [csvText, setCsvText] = useState("");
    //     const [preview, previewAction, previewPending] = useActionState(previewAccountCsvAction, {} as ImportState);
    //     const [result, importAction, importPending] = useActionState(importAccountCsvAction, {} as ImportState);
    //     const validRows = useMemo(() => preview.rows?.filter((row) => !row.error) ?? [], [preview.rows]);
    //
    //     async function loadFile(file?: File) {
    //         if (!file) return;
    //         if (file.size > 2 * 1024 * 1024) {
    //             setCsvText("");
    //             return;
    //         }
    //         setCsvText(await file.text());
    //     }
    //
    //     function downloadCredentials() {
    //         if (!result.credentials?.length) return;
    //         const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;
    //         const lines = [
    //             "username,display_name,role,temporary_password",
    //             ...result.credentials.map((row) => [row.username, row.displayName, row.role, row.password].map(quote).join(",")),
    //         ];
    //         const link = document.createElement("a");
    //         link.href = URL.createObjectURL(new Blob(["\uFEFF", lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    //         link.download = "zentrix-temporary-credentials.csv";
    //         link.click();
    //         URL.revokeObjectURL(link.href);
    //     }
    //
    //     const renderRows = (rows: ImportState["rows"]) =>
    //         rows?.map((row) => (
    //             <TableRow className="border-t border-border" key={`${row.rowNumber}-${row.username}`}>
    //                 <TableCell className="px-3 py-2 text-muted-foreground tabular-nums">{row.rowNumber}</TableCell>
    //                 <TableCell className="px-3 py-2 font-mono text-xs">{row.username || "—"}</TableCell>
    //                 <TableCell className="px-3 py-2">{row.displayName || "—"}</TableCell>
    //                 <TableCell className="px-3 py-2">{row.role || "—"}</TableCell>
    //                 <TableCell className="px-3 py-2">
    //                     {row.error ? (
    //                         <Badge variant="destructive">
    //                             {messages.users.rowErrors[row.error as keyof typeof messages.users.rowErrors] ?? t("users.invalid")}
    //                         </Badge>
    //                     ) : (
    //                         <Badge variant="default">{t("users.valid")}</Badge>
    //                     )}
    //                 </TableCell>
    //             </TableRow>
    //         ));
    //
    //     return (
    //         <div className="flex flex-col gap-4">
    //             <div className="flex flex-wrap items-center gap-3">
    //                 <Field className="w-fit">
    //                     <FieldLabel
    //                         className={buttonVariants({
    //                             variant: "outline",
    //                             className: "relative min-h-11 cursor-pointer focus-within:ring-3 focus-within:ring-ring/50",
    //                         })}
    //                         htmlFor="account-csv-file">
    //                         {t("users.chooseCsv")}
    //                     </FieldLabel>
    //                     <Input
    //                         accept=".csv,text/csv"
    //                         className="sr-only"
    //                         id="account-csv-file"
    //                         onChange={(event) => void loadFile(event.target.files?.[0])}
    //                         type="file"
    //                     />
    //                 </Field>
    //                 {csvText ? (
    //                     <span className="text-xs text-muted-foreground">{new Blob([csvText]).size.toLocaleString()} bytes</span>
    //                 ) : null}
    //             </div>
    //             <form action={previewAction} className="flex flex-col gap-3">
    //                 <input name="csvText" type="hidden" value={csvText} />
    //                 <Button className="min-h-11 w-fit" disabled={previewPending || !csvText} type="submit">
    //                     {previewPending ? t("common.saving") : t("users.preview")}
    //                 </Button>
    //             </form>
    //             {preview.error ? (
    //                 <Alert variant="destructive" role="alert">
    //                     <AlertDescription>
    //                         {messages.users.importErrors[preview.error as keyof typeof messages.users.importErrors] ??
    //                             t("common.error")}
    //                     </AlertDescription>
    //                 </Alert>
    //             ) : null}
    //             {preview.rows ? (
    //                 <>
    //                     <div className="overflow-x-auto border-y border-border">
    //                         <Table className="w-full min-w-[38rem] text-left text-sm">
    //                             <TableHeader>
    //                                 <TableRow className="text-xs text-muted-foreground">
    //                                     <TableHead className="px-3 py-2">#</TableHead>
    //                                     <TableHead className="px-3 py-2">{t("users.username")}</TableHead>
    //                                     <TableHead className="px-3 py-2">{t("users.displayName")}</TableHead>
    //                                     <TableHead className="px-3 py-2">{t("users.role")}</TableHead>
    //                                     <TableHead className="px-3 py-2">{t("users.validation")}</TableHead>
    //                                 </TableRow>
    //                             </TableHeader>
    //                             <TableBody>{renderRows(preview.rows)}</TableBody>
    //                         </Table>
    //                     </div>
    //                     {preview.rows.length > 200 ? (
    //                         <Alert variant="destructive" role="alert">
    //                             <AlertDescription>{t("users.batchLimit")}</AlertDescription>
    //                         </Alert>
    //                     ) : null}
    //                     <form action={importAction}>
    //                         <input name="csvText" type="hidden" value={csvText} />
    //                         <Button
    //                             className="min-h-11"
    //                             disabled={
    //                                 importPending ||
    //                                 validRows.length !== preview.rows.length ||
    //                                 !validRows.length ||
    //                                 preview.rows.length > 200
    //                             }
    //                             type="submit">
    //                             {importPending ? t("common.saving") : t("users.import")} ({validRows.length})
    //                         </Button>
    //                     </form>
    //                 </>
    //             ) : null}
    //             {result.error ? (
    //                 <Alert variant="destructive" role="alert">
    //                     <AlertDescription>
    //                         {messages.users.importErrors[result.error as keyof typeof messages.users.importErrors] ??
    //                             t("common.error")}
    //                     </AlertDescription>
    //                 </Alert>
    //             ) : null}
    //             {result.credentials?.length ? (
    //                 <section aria-labelledby="credentials-heading" className="flex flex-col gap-3 border-t border-border pt-4">
    //                     <h3 className="text-sm font-semibold" id="credentials-heading">
    //                         {t("users.createdCredentials")} · {result.imported}
    //                     </h3>
    //                     <p className="text-sm text-muted-foreground">{t("users.credentialsWarning")}</p>
    //                     <div className="overflow-x-auto border-y border-border">
    //                         <Table className="w-full min-w-[34rem] text-left text-sm">
    //                             <TableHeader>
    //                                 <TableRow className="text-xs text-muted-foreground">
    //                                     <TableHead className="px-3 py-2">{t("users.username")}</TableHead>
    //                                     <TableHead className="px-3 py-2">{t("users.displayName")}</TableHead>
    //                                     <TableHead className="px-3 py-2">{t("users.role")}</TableHead>
    //                                     <TableHead className="px-3 py-2">{t("users.temporaryPassword")}</TableHead>
    //                                 </TableRow>
    //                             </TableHeader>
    //                             <TableBody>
    //                                 {result.credentials.map((row) => (
    //                                     <TableRow className="border-t border-border" key={row.username}>
    //                                         <TableCell className="px-3 py-2 font-mono text-xs">{row.username}</TableCell>
    //                                         <TableCell className="px-3 py-2">{row.displayName}</TableCell>
    //                                         <TableCell className="px-3 py-2">
    //                                             {messages.users.roles[row.role as keyof typeof messages.users.roles]}
    //                                         </TableCell>
    //                                         <TableCell className="px-3 py-2 font-mono text-xs">{row.password}</TableCell>
    //                                     </TableRow>
    //                                 ))}
    //                             </TableBody>
    //                         </Table>
    //                     </div>
    //                     <Button variant="outline" className="min-h-11 w-fit" onClick={downloadCredentials} type="button">
    //                         {t("users.download")}
    //                     </Button>
    //                 </section>
    //             ) : null}
    //         </div>
    //     );
    // ===== 原始 UI 实现结束 =====
}
