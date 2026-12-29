/** 按最长路径匹配菜单；保留原始 value 用于选中状态、跳转和面包屑。 */
export function matchPortalMenu(entries: readonly { value: string; label: string }[], pathname: string) {
    let current: (typeof entries)[number] | undefined;
    let matchedPath = "";
    for (const entry of entries) {
        const path = entry.value.split(/[?#]/, 1)[0];
        if (!path || path.length <= matchedPath.length) continue;
        if (pathname === path || pathname.startsWith(`${path}/`)) {
            current = entry;
            matchedPath = path;
        }
    }
    return { current, isDetailRoute: Boolean(current && matchedPath !== pathname) };
}
