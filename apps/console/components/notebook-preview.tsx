import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/package-shadcn_ui/components/card";
import { CellContainer } from "@zentrix/package-nteract/components/cell/CellContainer";
import { CodeMirrorEditor } from "@zentrix/package-nteract/components/editor/codemirror-editor";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";

import { MarkdownContent } from "@/components/markdown-content";
import { stringify } from "@/lib/format";

type NotebookCellView = {
    id: string;
    cellType: "code" | "markdown";
    source: string;
    editable: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function sourceText(value: unknown): string {
    if (typeof value === "string") return value;
    if (Array.isArray(value) && value.every((line) => typeof line === "string")) return value.join("");
    return "";
}

export function notebookCells(value: unknown): NotebookCellView[] {
    if (!isRecord(value) || !Array.isArray(value.cells)) return [];
    return value.cells.flatMap((cell, index) => {
        if (!isRecord(cell) || (cell.cell_type !== "code" && cell.cell_type !== "markdown")) return [];
        const metadata = isRecord(cell.metadata) ? cell.metadata : {};
        const zentrix = isRecord(metadata.zentrix) ? metadata.zentrix : {};
        const tags = Array.isArray(metadata.tags) ? metadata.tags : [];
        return [
            {
                id: typeof cell.id === "string" && cell.id ? cell.id : `cell-${index + 1}`,
                cellType: cell.cell_type,
                source: sourceText(cell.source),
                editable: zentrix.editable === true || tags.includes("zentrix:answer"),
            },
        ];
    });
}

export function countNotebookCells(value: unknown) {
    return notebookCells(value).length;
}

export function JsonCell({ id, value }: { id: string; value: unknown }) {
    return (
        <CellContainer cellType="output" id={id}>
            <CodeMirrorEditor className="min-h-0" language="json" readOnly value={stringify(value, "—")} />
        </CellContainer>
    );
}

export function NotebookPreview({ notebook }: { notebook: unknown }) {
    const cells = notebookCells(notebook);
    if (!cells.length) {
        return (
            <Empty className="min-h-40 rounded-xl border border-dashed">
                <EmptyHeader>
                    <EmptyTitle>Notebook 模板为空</EmptyTitle>
                    <EmptyDescription>此任务没有可预览的代码或 Markdown 单元。</EmptyDescription>
                </EmptyHeader>
            </Empty>
        );
    }

    const codeCount = cells.filter((cell) => cell.cellType === "code").length;
    const markdownCount = cells.length - codeCount;
    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{codeCount} 个代码单元</Badge>
                <Badge variant="outline">{markdownCount} 个文本单元</Badge>
                <span className="text-sm text-muted-foreground">按任务模板顺序呈现。</span>
            </div>
            <div className="flex flex-col gap-4">
                {cells.map((cell, index) => {
                    const codeIndex = cells.slice(0, index + 1).filter((item) => item.cellType === "code").length;
                    const markdownIndex = cells.slice(0, index + 1).filter((item) => item.cellType === "markdown").length;
                    return (
                        <Card className="gap-0 py-0" key={`${cell.id}-${index}`}>
                            <CardHeader className="border-b py-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <CardTitle className="font-mono text-sm">
                                        {cell.cellType === "code" ? `Python ${codeIndex}` : `Markdown ${markdownIndex}`}
                                    </CardTitle>
                                    <Badge variant={cell.editable ? "secondary" : "outline"}>
                                        {cell.editable ? "学员填写" : "模板内容"}
                                    </Badge>
                                </div>
                                <CardDescription className="sr-only">
                                    {cell.cellType === "code" ? "代码单元" : "文本单元"}
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="py-1">
                                {cell.cellType === "code" ? (
                                    <CellContainer cellType="code" id={`template-${cell.id}-${index}`}>
                                        <CodeMirrorEditor
                                            className="min-h-0"
                                            language="python"
                                            readOnly
                                            value={cell.source || "# 空白代码单元"}
                                        />
                                    </CellContainer>
                                ) : (
                                    <div className="px-4 py-3">
                                        {cell.source.trim() ? (
                                            <MarkdownContent source={cell.source} />
                                        ) : (
                                            <p className="text-sm text-muted-foreground">空白文本单元</p>
                                        )}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    );
                })}
            </div>
        </div>
    );
}

function readTestConfig(value: unknown) {
    if (!isRecord(value)) return null;
    const mode = value.mode === "io" || value.mode === "pytest" ? value.mode : null;
    const tests = Array.isArray(value.tests) ? value.tests.filter(isRecord) : [];
    if (!mode || !tests.length) return null;
    return { mode, tests };
}

export function TestConfigView({ config, id }: { config: unknown; id: string }) {
    const parsed = readTestConfig(config);
    if (!parsed) return <JsonCell id={id} value={config} />;

    const publicCount = parsed.tests.filter((test) => test.visibility === "public").length;
    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{parsed.mode === "io" ? "输入 / 输出比对" : "pytest 用例"}</Badge>
                <span className="text-sm text-muted-foreground">
                    {parsed.tests.length} 个用例 · {publicCount} 个公开 · {parsed.tests.length - publicCount} 个隐藏
                </span>
            </div>
            <div className="flex flex-col gap-4">
                {parsed.tests.map((test, index) => {
                    const testId = `${id}-${index}`;
                    const visibility = test.visibility === "public" ? "公开" : "隐藏";
                    return (
                        <Card className="gap-0 py-0" key={testId}>
                            <CardHeader className="border-b py-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <CardTitle className="text-sm">用例 {index + 1}</CardTitle>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Badge variant={test.visibility === "public" ? "secondary" : "outline"}>
                                            {visibility}
                                        </Badge>
                                        <span className="text-xs text-muted-foreground tabular-nums">
                                            {String(test.points ?? "—")} 分
                                        </span>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent className="flex flex-col gap-3 py-3">
                                {typeof test.code === "string" ? (
                                    <CellContainer cellType="code" id={`${testId}-code`}>
                                        <CodeMirrorEditor
                                            className="min-h-0"
                                            language="python"
                                            readOnly
                                            value={test.code || "# 空测试代码"}
                                        />
                                    </CellContainer>
                                ) : (
                                    <>
                                        <div className="flex flex-col gap-2">
                                            <p className="text-xs font-medium text-muted-foreground">标准输入</p>
                                            <CellContainer cellType="code" id={`${testId}-input`}>
                                                <CodeMirrorEditor
                                                    className="min-h-0"
                                                    language="plain"
                                                    readOnly
                                                    value={String(test.input ?? "")}
                                                />
                                            </CellContainer>
                                        </div>
                                        <div className="flex flex-col gap-2">
                                            <p className="text-xs font-medium text-muted-foreground">期望输出</p>
                                            <CellContainer cellType="output" id={`${testId}-output`}>
                                                <CodeMirrorEditor
                                                    className="min-h-0"
                                                    language="plain"
                                                    readOnly
                                                    value={String(test.expectedOutput ?? "")}
                                                />
                                            </CellContainer>
                                        </div>
                                    </>
                                )}
                            </CardContent>
                        </Card>
                    );
                })}
            </div>
            <details className="group">
                <summary className="w-fit cursor-pointer text-sm text-muted-foreground transition-colors hover:text-foreground">
                    查看原始 JSON
                </summary>
                <div className="mt-3">
                    <JsonCell id={`${id}-raw`} value={config} />
                </div>
            </details>
        </div>
    );
}
