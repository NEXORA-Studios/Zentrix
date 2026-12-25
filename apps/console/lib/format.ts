/** 平台时区的显示基准；显式传入时区时以调用方为准，保证服务端与客户端渲染一致。 */
export const PLATFORM_TIMEZONE = "Asia/Shanghai";

export function formatDateTime(value: string | null | undefined, timeZone: string = PLATFORM_TIMEZONE): string | null {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    const options: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short" };
    try {
        return new Intl.DateTimeFormat("zh-CN", { ...options, timeZone }).format(date);
    } catch {
        return new Intl.DateTimeFormat("zh-CN", options).format(date);
    }
}

export function formatDate(value: string | null | undefined, timeZone: string = PLATFORM_TIMEZONE): string | null {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    const options: Intl.DateTimeFormatOptions = { dateStyle: "medium" };
    try {
        return new Intl.DateTimeFormat("zh-CN", { ...options, timeZone }).format(date);
    } catch {
        return new Intl.DateTimeFormat("zh-CN", options).format(date);
    }
}

export type Tone = "default" | "secondary" | "outline" | "destructive";

export function roleLabel(role: string): string {
    switch (role) {
        case "student":
            return "学员";
        case "teacher":
            return "教师";
        case "admin":
            return "组织管理员";
        case "console":
            return "平台运维";
        default:
            return role;
    }
}

export function accountStatusLabel(status: string): { label: string; tone: Tone } {
    return status === "active" ? { label: "启用", tone: "default" } : { label: "停用", tone: "secondary" };
}

export function classStatusLabel(status: string): { label: string; tone: Tone } {
    switch (status) {
        case "active":
            return { label: "进行中", tone: "default" };
        case "completed":
            return { label: "已结班", tone: "secondary" };
        case "disabled":
            return { label: "已停用", tone: "outline" };
        default:
            return { label: status, tone: "outline" };
    }
}

export function versionStatusLabel(status: string): { label: string; tone: Tone } {
    switch (status) {
        case "published":
            return { label: "已发布", tone: "default" };
        case "in_review":
            return { label: "审核中", tone: "secondary" };
        case "withdrawn":
            return { label: "已下架", tone: "outline" };
        case "draft":
            return { label: "草稿", tone: "secondary" };
        default:
            return { label: status, tone: "outline" };
    }
}

export function offeringStatusLabel(status: string): { label: string; tone: Tone } {
    switch (status) {
        case "active":
            return { label: "开放中", tone: "default" };
        case "completed":
            return { label: "已结束", tone: "secondary" };
        case "disabled":
            return { label: "已禁用", tone: "destructive" };
        default:
            return { label: status, tone: "outline" };
    }
}

export function environmentStatusLabel(status: string): { label: string; tone: Tone } {
    switch (status) {
        case "active":
            return { label: "启用", tone: "default" };
        case "retired":
            return { label: "已停用", tone: "secondary" };
        case "unverified":
            return { label: "未验证", tone: "outline" };
        default:
            return { label: status, tone: "outline" };
    }
}

export function serviceStatusLabel(status: string): { label: string; tone: Tone } {
    switch (status) {
        case "healthy":
            return { label: "正常", tone: "default" };
        case "degraded":
            return { label: "部分降级", tone: "destructive" };
        case "offline":
            return { label: "离线", tone: "destructive" };
        case "unavailable":
            return { label: "不可用", tone: "outline" };
        default:
            return { label: status, tone: "outline" };
    }
}

export function queueStatusLabel(status: string): { label: string; tone: Tone } {
    switch (status) {
        case "queued":
            return { label: "排队中", tone: "secondary" };
        case "running":
            return { label: "执行中", tone: "default" };
        case "system_failure":
            return { label: "平台故障", tone: "destructive" };
        case "completed":
            return { label: "已完成", tone: "secondary" };
        default:
            return { label: status, tone: "outline" };
    }
}

export function auditResultLabel(result: string): { label: string; tone: Tone } {
    return result === "success" ? { label: "成功", tone: "secondary" } : { label: result, tone: "destructive" };
}

export function nodeStatusLabel(status: string): { label: string; tone: Tone } {
    switch (status) {
        case "healthy":
            return { label: "正常", tone: "default" };
        case "degraded":
            return { label: "降级", tone: "destructive" };
        case "offline":
            return { label: "离线", tone: "outline" };
        default:
            return { label: status, tone: "outline" };
    }
}

export function questionKindLabel(kind: string) {
    switch (kind) {
        case "single_choice":
            return "单选题";
        case "multiple_choice":
            return "多选题";
        case "boolean":
            return "判断题";
        case "python":
            return "编程题";
        default:
            return kind;
    }
}

export function formatAnswer(value: unknown): string {
    if (value === null || value === undefined) return "—";
    if (Array.isArray(value)) return value.join("、");
    if (typeof value === "object") return JSON.stringify(value);
    return String(value);
}

export function stringify(value: unknown, fallback = ""): string {
    if (value === null || value === undefined) return fallback;
    try {
        return JSON.stringify(value, null, 2);
    } catch {
        return fallback;
    }
}

export function formatStoredJson(value: unknown, fallback = "—"): string {
    if (value === null || value === undefined || value === "") return fallback;
    if (typeof value === "string") {
        const text = value.trim();
        if (!text) return fallback;
        try {
            return JSON.stringify(JSON.parse(text), null, 2);
        } catch {
            return value;
        }
    }
    return stringify(value, fallback);
}

export function formatBytesMiB(used: number | null, capacity: number | null): string {
    if (used === null && capacity === null) return "—";
    const usedLabel = used === null ? "—" : `${Math.round(used)} MiB`;
    const capacityLabel = capacity === null ? "—" : `${Math.round(capacity)} MiB`;
    return `${usedLabel} / ${capacityLabel}`;
}

export function percent(used: number | null, capacity: number | null): number | null {
    if (used === null || capacity === null || capacity <= 0) return null;
    return Math.min(100, Math.max(0, Math.round((used / capacity) * 100)));
}
