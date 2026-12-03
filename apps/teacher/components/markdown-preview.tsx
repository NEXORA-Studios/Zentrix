"use client";

import { isValidElement, type ReactNode } from "react";
import { CodeBlock, CodeBlockContent } from "@zentrix/ui/components/code-block";
import { Table, TableCell, TableHead } from "@zentrix/ui/components/table";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

const components: Components = {
    h1: ({ children }) => <h2 className="mt-6 mb-3 text-lg font-semibold first:mt-0">{children}</h2>,
    h2: ({ children }) => <h2 className="mt-6 mb-3 text-base font-semibold first:mt-0">{children}</h2>,
    h3: ({ children }) => <h3 className="mt-5 mb-2 text-sm font-semibold first:mt-0">{children}</h3>,
    p: ({ children }) => <p className="mb-3 leading-6 last:mb-0">{children}</p>,
    ul: ({ children }) => <ul className="mb-3 list-disc space-y-1 pl-6">{children}</ul>,
    ol: ({ children }) => <ol className="mb-3 list-decimal space-y-1 pl-6">{children}</ol>,
    li: ({ children }) => <li className="pl-1 leading-6">{children}</li>,
    blockquote: ({ children }) => (
        <blockquote className="mb-3 border-l-2 border-primary pl-4 text-muted-foreground">{children}</blockquote>
    ),
    a: ({ children, href }) => (
        <a className="text-primary underline underline-offset-2" href={href}>
            {children}
        </a>
    ),
    pre: ({ children }) => (
        <CodeBlock size="sm" className="mb-3">
            <CodeBlockContent>
                {isValidElement<{ children?: ReactNode }>(children) ? children.props.children : children}
            </CodeBlockContent>
        </CodeBlock>
    ),
    code: ({ children, className }) =>
        className ? (
            <code className="font-mono text-xs">{children}</code>
        ) : (
            <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">{children}</code>
        ),
    table: ({ children }) => (
        <div className="mb-3 max-w-full overflow-x-auto">
            <Table className="w-full border-collapse text-left text-xs">{children}</Table>
        </div>
    ),
    th: ({ children }) => <TableHead className="border border-border bg-muted px-2 py-1.5 font-semibold">{children}</TableHead>,
    td: ({ children }) => <TableCell className="border border-border px-2 py-1.5 align-top">{children}</TableCell>,
};

export function MarkdownPreview({ source }: { source: string }) {
    return (
        <div className="min-w-0 text-sm leading-6">
            <ReactMarkdown
                components={components}
                remarkPlugins={[remarkGfm]}
                urlTransform={(url, key) => (key === "src" && /^https?:\/\//i.test(url) ? "" : url)}>
                {source}
            </ReactMarkdown>
        </div>
    );
}
