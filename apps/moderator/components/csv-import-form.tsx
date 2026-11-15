"use client";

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
            <tr className="border-t border-border" key={`${row.rowNumber}-${row.username}`}>
                <td className="px-3 py-2 text-muted-foreground tabular-nums">{row.rowNumber}</td>
                <td className="px-3 py-2 font-mono text-xs">{row.username || "—"}</td>
                <td className="px-3 py-2">{row.displayName || "—"}</td>
                <td className="px-3 py-2">{row.role || "—"}</td>
                <td className="px-3 py-2">
                    {row.error ? (
                        <span className="z-state z-state-warning">
                            {copy.users.rowErrors[row.error as keyof typeof copy.users.rowErrors] ?? copy.users.invalid}
                        </span>
                    ) : (
                        <span className="z-state z-state-good">{copy.users.valid}</span>
                    )}
                </td>
            </tr>
        ));

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex min-h-11 cursor-pointer items-center rounded-md border border-border bg-card px-3 text-sm font-medium focus-within:outline-2 focus-within:outline-ring hover:bg-muted">
                    {copy.users.chooseCsv}
                    <input
                        accept=".csv,text/csv"
                        className="sr-only"
                        onChange={(event) => void loadFile(event.target.files?.[0])}
                        type="file"
                    />
                </label>
                {csvText ? (
                    <span className="text-xs text-muted-foreground">{new Blob([csvText]).size.toLocaleString()} bytes</span>
                ) : null}
            </div>
            <form action={previewAction} className="flex flex-col gap-3">
                <input name="csvText" type="hidden" value={csvText} />
                <button
                    className="inline-flex min-h-11 w-fit items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                    disabled={previewPending || !csvText}
                    type="submit">
                    {previewPending ? copy.common.saving : copy.users.preview}
                </button>
            </form>
            {preview.error ? (
                <p className="text-sm text-destructive" role="alert">
                    {copy.users.importErrors[preview.error as keyof typeof copy.users.importErrors] ?? copy.common.error}
                </p>
            ) : null}
            {preview.rows ? (
                <>
                    <div className="overflow-x-auto border-y border-border">
                        <table className="w-full min-w-[38rem] text-left text-sm">
                            <thead>
                                <tr className="text-xs text-muted-foreground">
                                    <th className="px-3 py-2">#</th>
                                    <th className="px-3 py-2">{copy.users.username}</th>
                                    <th className="px-3 py-2">{copy.users.displayName}</th>
                                    <th className="px-3 py-2">{copy.users.role}</th>
                                    <th className="px-3 py-2">{copy.users.validation}</th>
                                </tr>
                            </thead>
                            <tbody>{renderRows(preview.rows)}</tbody>
                        </table>
                    </div>
                    {preview.rows.length > 200 ? (
                        <p className="text-sm text-destructive" role="alert">
                            {copy.users.batchLimit}
                        </p>
                    ) : null}
                    <form action={importAction}>
                        <input name="csvText" type="hidden" value={csvText} />
                        <button
                            className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                            disabled={
                                importPending ||
                                validRows.length !== preview.rows.length ||
                                !validRows.length ||
                                preview.rows.length > 200
                            }
                            type="submit">
                            {importPending ? copy.common.saving : copy.users.import} ({validRows.length})
                        </button>
                    </form>
                </>
            ) : null}
            {result.error ? (
                <p className="text-sm text-destructive" role="alert">
                    {copy.users.importErrors[result.error as keyof typeof copy.users.importErrors] ?? copy.common.error}
                </p>
            ) : null}
            {result.credentials?.length ? (
                <section aria-labelledby="credentials-heading" className="flex flex-col gap-3 border-t border-border pt-4">
                    <h3 className="text-sm font-semibold" id="credentials-heading">
                        {copy.users.createdCredentials} · {result.imported}
                    </h3>
                    <p className="text-sm text-muted-foreground">{copy.users.credentialsWarning}</p>
                    <div className="overflow-x-auto border-y border-border">
                        <table className="w-full min-w-[34rem] text-left text-sm">
                            <thead>
                                <tr className="text-xs text-muted-foreground">
                                    <th className="px-3 py-2">{copy.users.username}</th>
                                    <th className="px-3 py-2">{copy.users.displayName}</th>
                                    <th className="px-3 py-2">{copy.users.role}</th>
                                    <th className="px-3 py-2">{copy.users.temporaryPassword}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {result.credentials.map((row) => (
                                    <tr className="border-t border-border" key={row.username}>
                                        <td className="px-3 py-2 font-mono text-xs">{row.username}</td>
                                        <td className="px-3 py-2">{row.displayName}</td>
                                        <td className="px-3 py-2">{copy.users.roles[row.role]}</td>
                                        <td className="px-3 py-2 font-mono text-xs">{row.password}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <button
                        className="inline-flex min-h-11 w-fit items-center rounded-md border border-border bg-card px-4 text-sm font-semibold hover:bg-muted"
                        onClick={downloadCredentials}
                        type="button">
                        {copy.users.download}
                    </button>
                </section>
            ) : null}
        </div>
    );
}
