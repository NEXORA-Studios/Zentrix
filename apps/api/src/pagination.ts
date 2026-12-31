import type { Pagination } from "@zentrix/package-api_client/types";

export interface PageRequest {
    page: number;
    pageSize: number;
    offset: number;
}

export function pageRequest(
    url: URL,
    options: { pageParam?: string; pageSizeParam?: string; defaultPageSize?: number; maxPageSize?: number } = {}
): PageRequest {
    const pageParam = options.pageParam ?? "page";
    const pageSizeParam = options.pageSizeParam ?? "pageSize";
    const defaultPageSize = options.defaultPageSize ?? 25;
    const maxPageSize = options.maxPageSize ?? 100;
    const rawPage = Number(url.searchParams.get(pageParam));
    const rawSize = Number(url.searchParams.get(pageSizeParam));
    const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
    const pageSize =
        Number.isSafeInteger(rawSize) && rawSize > 0 ? Math.min(rawSize, maxPageSize) : defaultPageSize;
    return { page, pageSize, offset: (page - 1) * pageSize };
}

export function paginationMeta(request: PageRequest, total: number | null | undefined): Pagination {
    return { page: request.page, pageSize: request.pageSize, total: total ?? 0 };
}

export async function collectPages<T>(
    load: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>,
    batch = 100
): Promise<T[]> {
    const rows: T[] = [];
    for (;;) {
        const { data, error } = await load(rows.length, rows.length + batch - 1);
        if (error) throw error;
        if (!Array.isArray(data)) return rows;
        rows.push(...(data as T[]));
        if (data.length < batch) return rows;
    }
}
