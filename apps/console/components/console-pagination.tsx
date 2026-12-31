"use client";

import {
    Pagination,
    PaginationContent,
    PaginationItem,
    PaginationNext,
    PaginationPrevious,
} from "@zentrix/package-shadcn_ui/components/pagination";

export function ConsolePagination({
    page,
    pageSize,
    total,
    path,
    params = {},
    label = "分页",
    pageParam = "page",
}: {
    page: number;
    pageSize: number;
    total: number;
    path: string;
    params?: Record<string, string | undefined>;
    label?: string;
    pageParam?: string;
}) {
    const pageCount = Math.ceil(total / pageSize);
    if (pageCount <= 1) return null;
    const href = (target: number) => {
        const query = new URLSearchParams();
        for (const [key, value] of Object.entries(params)) {
            if (value) query.set(key, value);
        }
        if (target > 1) query.set(pageParam, String(target));
        const suffix = query.toString();
        return `${path}${suffix ? `?${suffix}` : ""}`;
    };
    return (
        <Pagination aria-label={label}>
            <PaginationContent>
                {page > 1 ? (
                    <PaginationItem>
                        <PaginationPrevious
                            aria-label="上一页"
                            className="min-h-11 min-w-11"
                            href={href(page - 1)}
                            text="上一页"
                        />
                    </PaginationItem>
                ) : null}
                <PaginationItem>
                    第 {page} / {pageCount} 页（共 {total} 条）
                </PaginationItem>
                {page < pageCount ? (
                    <PaginationItem>
                        <PaginationNext
                            aria-label="下一页"
                            className="min-h-11 min-w-11"
                            href={href(page + 1)}
                            text="下一页"
                        />
                    </PaginationItem>
                ) : null}
            </PaginationContent>
        </Pagination>
    );
}
