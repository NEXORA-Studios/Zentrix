import type { Components } from "react-markdown";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";

import { CellContainer } from "@zentrix/package-nteract/components/cell/CellContainer";
import { CodeMirrorEditor, type CodeMirrorEditorProps } from "@zentrix/package-nteract/components/editor/codemirror-editor";
import { Table, TableCell, TableHead } from "@zentrix/package-shadcn_ui/components/table";

const components: Components = {
    h1: ({ children }) => <h2 className="mt-8 mb-4 text-xl font-semibold first:mt-0">{children}</h2>,
    h2: ({ children }) => <h2 className="mt-7 mb-3 text-lg font-semibold first:mt-0">{children}</h2>,
    h3: ({ children }) => <h3 className="mt-6 mb-2 text-base font-semibold first:mt-0">{children}</h3>,
    p: ({ children }) => <p className="mb-4 leading-7 last:mb-0">{children}</p>,
    ul: ({ children }) => <ul className="mb-4 list-disc ps-6">{children}</ul>,
    ol: ({ children }) => <ol className="mb-4 list-decimal ps-6">{children}</ol>,
    li: ({ children }) => <li className="ps-1 leading-7">{children}</li>,
    blockquote: ({ children }) => (
        <blockquote className="mb-4 border-s-2 border-primary ps-4 text-muted-foreground">{children}</blockquote>
    ),
    a: ({ children, href }) => (
        <a className="text-primary underline underline-offset-2" href={href} rel="noreferrer" target="_blank">
            {children}
        </a>
    ),
    pre: ({ children }) => {
        const code = Array.isArray(children) ? children[0] : children;
        const source = typeof code === "object" && code !== null && "props" in code ? String(code.props.children ?? "") : "";
        const className =
            typeof code === "object" && code !== null && "props" in code ? String(code.props.className ?? "") : "";
        const detectedLanguage = /language-(\w+)/.exec(className)?.[1] ?? "plain";
        const supportedLanguages: CodeMirrorEditorProps["language"][] = [
            "python",
            "ipython",
            "markdown",
            "sql",
            "html",
            "javascript",
            "typescript",
            "json",
            "plain",
        ];
        const language = supportedLanguages.includes(detectedLanguage as CodeMirrorEditorProps["language"])
            ? (detectedLanguage as CodeMirrorEditorProps["language"])
            : "plain";
        return (
            <CellContainer cellType="code" id={`markdown-code-${source.length}`}>
                <CodeMirrorEditor className="min-h-0" language={language} readOnly value={source} />
            </CellContainer>
        );
    },
    code: ({ children, className }) =>
        className ? (
            <code className="font-mono text-[0.9em]">{children}</code>
        ) : (
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.9em]">{children}</code>
        ),
    table: ({ children }) => (
        <div className="mb-4 max-w-full overflow-x-auto">
            <Table className="w-full border-collapse text-left text-sm">{children}</Table>
        </div>
    ),
    th: ({ children }) => <TableHead className="border border-border bg-muted px-3 py-2 font-semibold">{children}</TableHead>,
    td: ({ children }) => <TableCell className="border border-border px-3 py-2 align-top">{children}</TableCell>,
};

export function MarkdownContent({ source }: { source: string }) {
    return (
        <div className="min-w-0 text-[0.9375rem] leading-7">
            <ReactMarkdown
                components={components}
                remarkPlugins={[remarkGfm]}
                urlTransform={(url, key) => (key === "src" && /^https?:\/\//i.test(url) ? "" : defaultUrlTransform(url))}>
                {source}
            </ReactMarkdown>
        </div>
    );
}
