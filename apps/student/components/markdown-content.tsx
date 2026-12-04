"use client";

// const components: Components = {
//     h1: ({ children }) => <h2 className="mt-8 mb-4 text-xl font-semibold first:mt-0">{children}</h2>,
//     h2: ({ children }) => <h2 className="mt-7 mb-3 text-lg font-semibold first:mt-0">{children}</h2>,
//     h3: ({ children }) => <h3 className="mt-6 mb-2 text-base font-semibold first:mt-0">{children}</h3>,
//     p: ({ children }) => <p className="mb-4 leading-7 last:mb-0">{children}</p>,
//     ul: ({ children }) => <ul className="mb-4 list-disc space-y-1 pl-6">{children}</ul>,
//     ol: ({ children }) => <ol className="mb-4 list-decimal space-y-1 pl-6">{children}</ol>,
//     li: ({ children }) => <li className="pl-1 leading-7">{children}</li>,
//     blockquote: ({ children }) => (
//         <blockquote className="mb-4 border-l-2 border-primary pl-4 text-muted-foreground">{children}</blockquote>
//     ),
//     a: ({ children, href }) => (
//         <a className="text-primary underline underline-offset-2" href={href}>
//             {children}
//         </a>
//     ),
//     pre: ({ children }) => (
//         <CodeBlock size="sm" className="mb-4">
//             <CodeBlockContent>
//                 {isValidElement<{ children?: ReactNode }>(children) ? children.props.children : children}
//             </CodeBlockContent>
//         </CodeBlock>
//     ),
//     code: ({ children, className }) =>
//         className ? (
//             <code className="font-mono text-[0.9em]">{children}</code>
//         ) : (
//             <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.9em]">{children}</code>
//         ),
//     table: ({ children }) => (
//         <div className="mb-4 max-w-full overflow-x-auto">
//             <Table className="w-full border-collapse text-left text-sm">{children}</Table>
//         </div>
//     ),
//     th: ({ children }) => <TableHead className="border border-border bg-muted px-3 py-2 font-semibold">{children}</TableHead>,
//     td: ({ children }) => <TableCell className="border border-border px-3 py-2 align-top">{children}</TableCell>,
// };

export function MarkdownContent({ source }: { source: string }) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     return (
    //         <div className="min-w-0 text-[0.9375rem] leading-7">
    //             <ReactMarkdown
    //                 components={components}
    //                 remarkPlugins={[remarkGfm]}
    //                 urlTransform={(url, key) => (key === "src" && /^https?:\/\//i.test(url) ? "" : url)}>
    //                 {source}
    //             </ReactMarkdown>
    //         </div>
    //     );
    // ===== 原始 UI 实现结束 =====
}
