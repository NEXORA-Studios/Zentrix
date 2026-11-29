"use client";

import { Field, FieldLabel } from "@zentrix/ui/components/field";
import { Alert, AlertDescription } from "@zentrix/ui/components/alert";
import { Badge } from "@zentrix/ui/components/badge";
import { Button, buttonVariants } from "@zentrix/ui/components/button";
import { Input } from "@zentrix/ui/components/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@zentrix/ui/components/table";
import { useActionState, useMemo, useState } from "react";
import { importAccountCsvAction, previewAccountCsvAction } from "@/app/actions/administration";
import type { ImportState } from "@/app/actions/administration";

export function CsvImportForm({ copy }: { copy: (typeof import("@/lib/messages").messages)["zh-CN"] }) {
    const [csvText, setCsvText] = useState("");
    const [preview, previewAction, previewPending] = useActionState(previewAccountCsvAction, {} as ImportState);
    const [result, importAction, importPending] = useActionState(importAccountCsvAction, {} as ImportState);
    const validRows = useMemo(() => preview.rows?.filter((row) => !row.error) ?? [], [preview.rows]);

    async function loadFile(file?: File) {
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) {
            setCsvText("");
            return;
        }
        setCsvText(await file.text());
    }

    function downloadCredentials() {
        if (!result.credentials?.length) return;
        const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;
        const lines = [
            "username,display_name,role,temporary_password",
            ...result.credentials.map((row) => [row.username, row.displayName, row.role, row.password].map(quote).join(",")),
        ];
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob(["\uFEFF", lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
        link.download = "zentrix-temporary-credentials.csv";
        link.click();
        URL.revokeObjectURL(link.href);
    }

    const renderRows = (rows: ImportState["rows"]) =>
        rows?.map((row) => (
            <TableRow className="border-t border-border" key={`${row.rowNumber}-${row.username}`}>
                <TableCell className="px-3 py-2 text-muted-foreground tabular-nums">{row.rowNumber}</TableCell>
                <TableCell className="px-3 py-2 font-mono text-xs">{row.username || "—"}</TableCell>
                <TableCell className="px-3 py-2">{row.displayName || "—"}</TableCell>
                <TableCell className="px-3 py-2">{row.role || "—"}</TableCell>
                <TableCell className="px-3 py-2">
                    {row.error ? (
                        <Badge variant="destructive">
                            {copy.users.rowErrors[row.error as keyof typeof copy.users.rowErrors] ?? copy.users.invalid}
                        </Badge>
                    ) : (
                        <Badge variant="default">{copy.users.valid}</Badge>
                    )}
                </TableCell>
            </TableRow>
        ));

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
                <Field className="w-fit">
                    <FieldLabel
                        className={buttonVariants({
                            variant: "outline",
                            className: "relative min-h-11 cursor-pointer focus-within:ring-3 focus-within:ring-ring/50",
                        })}
                        htmlFor="account-csv-file">
                        {copy.users.chooseCsv}
                    </FieldLabel>
                    <Input
                        accept=".csv,text/csv"
                        className="sr-only"
                        id="account-csv-file"
                        onChange={(event) => void loadFile(event.target.files?.[0])}
                        type="file"
                    />
                </Field>
                {csvText ? (
                    <span className="text-xs text-muted-foreground">{new Blob([csvText]).size.toLocaleString()} bytes</span>
                ) : null}
            </div>
            <form action={previewAction} className="flex flex-col gap-3">
                <input name="csvText" type="hidden" value={csvText} />
                <Button className="min-h-11 w-fit" disabled={previewPending || !csvText} type="submit">
                    {previewPending ? copy.common.saving : copy.users.preview}
                </Button>
            </form>
            {preview.error ? (
                <Alert variant="destructive" role="alert">
                    <AlertDescription>
                        {copy.users.importErrors[preview.error as keyof typeof copy.users.importErrors] ?? copy.common.error}
                    </AlertDescription>
                </Alert>
            ) : null}
            {preview.rows ? (
                <>
                    <div className="overflow-x-auto border-y border-border">
                        <Table className="w-full min-w-[38rem] text-left text-sm">
                            <TableHeader>
                                <TableRow className="text-xs text-muted-foreground">
                                    <TableHead className="px-3 py-2">#</TableHead>
                                    <TableHead className="px-3 py-2">{copy.users.username}</TableHead>
                                    <TableHead className="px-3 py-2">{copy.users.displayName}</TableHead>
                                    <TableHead className="px-3 py-2">{copy.users.role}</TableHead>
                                    <TableHead className="px-3 py-2">{copy.users.validation}</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>{renderRows(preview.rows)}</TableBody>
                        </Table>
                    </div>
                    {preview.rows.length > 200 ? (
                        <Alert variant="destructive" role="alert">
                            <AlertDescription>{copy.users.batchLimit}</AlertDescription>
                        </Alert>
                    ) : null}
                    <form action={importAction}>
                        <input name="csvText" type="hidden" value={csvText} />
                        <Button
                            className="min-h-11"
                            disabled={
                                importPending ||
                                validRows.length !== preview.rows.length ||
                                !validRows.length ||
                                preview.rows.length > 200
                            }
                            type="submit">
                            {importPending ? copy.common.saving : copy.users.import} ({validRows.length})
                        </Button>
                    </form>
                </>
            ) : null}
            {result.error ? (
                <Alert variant="destructive" role="alert">
                    <AlertDescription>
                        {copy.users.importErrors[result.error as keyof typeof copy.users.importErrors] ?? copy.common.error}
                    </AlertDescription>
                </Alert>
            ) : null}
            {result.credentials?.length ? (
                <section aria-labelledby="credentials-heading" className="flex flex-col gap-3 border-t border-border pt-4">
                    <h3 className="text-sm font-semibold" id="credentials-heading">
                        {copy.users.createdCredentials} · {result.imported}
                    </h3>
                    <p className="text-sm text-muted-foreground">{copy.users.credentialsWarning}</p>
                    <div className="overflow-x-auto border-y border-border">
                        <Table className="w-full min-w-[34rem] text-left text-sm">
                            <TableHeader>
                                <TableRow className="text-xs text-muted-foreground">
                                    <TableHead className="px-3 py-2">{copy.users.username}</TableHead>
                                    <TableHead className="px-3 py-2">{copy.users.displayName}</TableHead>
                                    <TableHead className="px-3 py-2">{copy.users.role}</TableHead>
                                    <TableHead className="px-3 py-2">{copy.users.temporaryPassword}</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {result.credentials.map((row) => (
                                    <TableRow className="border-t border-border" key={row.username}>
                                        <TableCell className="px-3 py-2 font-mono text-xs">{row.username}</TableCell>
                                        <TableCell className="px-3 py-2">{row.displayName}</TableCell>
                                        <TableCell className="px-3 py-2">{copy.users.roles[row.role]}</TableCell>
                                        <TableCell className="px-3 py-2 font-mono text-xs">{row.password}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                    <Button variant="outline" className="min-h-11 w-fit" onClick={downloadCredentials} type="button">
                        {copy.users.download}
                    </Button>
                </section>
            ) : null}
        </div>
    );
}
