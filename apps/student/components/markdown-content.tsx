"use client";

import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

const components: Components = {
    h1: ({ children }) => <h2 className="mt-8 mb-4 text-xl font-semibold first:mt-0">{children}</h2>,
    h2: ({ children }) => <h2 className="mt-7 mb-3 text-lg font-semibold first:mt-0">{children}</h2>,
    h3: ({ children }) => <h3 className="mt-6 mb-2 text-base font-semibold first:mt-0">{children}</h3>,
    p: ({ children }) => <p className="mb-4 leading-7 last:mb-0">{children}</p>,
    ul: ({ children }) => <ul className="mb-4 list-disc space-y-1 pl-6">{children}</ul>,
    ol: ({ children }) => <ol className="mb-4 list-decimal space-y-1 pl-6">{children}</ol>,
    li: ({ children }) => <li className="pl-1 leading-7">{children}</li>,
    blockquote: ({ children }) => (
        <blockquote className="mb-4 border-l-2 border-primary pl-4 text-muted-foreground">{children}</blockquote>
    ),
    a: ({ children, href }) => (
        <a className="text-primary underline underline-offset-2" href={href}>
            {children}
        </a>
    ),
    pre: ({ children }) => (
        <pre className="mb-4 overflow-x-auto rounded-md border border-border bg-muted p-4 text-sm leading-6">{children}</pre>
    ),
    code: ({ children, className }) =>
        className ? (
            <code className="font-mono text-[0.9em]">{children}</code>
        ) : (
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.9em]">{children}</code>
        ),
    table: ({ children }) => (
        <div className="mb-4 max-w-full overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">{children}</table>
        </div>
    ),
    th: ({ children }) => <th className="border border-border bg-muted px-3 py-2 font-semibold">{children}</th>,
    td: ({ children }) => <td className="border border-border px-3 py-2 align-top">{children}</td>,
};

export function MarkdownContent({ source }: { source: string }) {
    return (
        <div className="min-w-0 text-[0.9375rem] leading-7">
            <ReactMarkdown
                components={components}
                remarkPlugins={[remarkGfm]}
                urlTransform={(url, key) => (key === "src" && /^https?:\/\//i.test(url) ? "" : url)}>
                {source}
            </ReactMarkdown>
        </div>
    );
}
