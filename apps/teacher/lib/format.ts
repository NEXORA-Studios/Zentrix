/** 课程内容时间统一按北京时间编辑；班级安排按班级时区编辑。 */
export const COURSE_EDIT_TIMEZONE = "Asia/Shanghai";

const pad = (value: number, length = 2) => String(value).padStart(length, "0");

function zonedParts(date: Date, timeZone: string) {
    const formatter = new Intl.DateTimeFormat("en-CA", {
        timeZone,
        hour12: false,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
    });
    const parts = formatter.formatToParts(date);
    const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? "0");
    return {
        year: value("year"),
        month: value("month"),
        day: value("day"),
        hour: value("hour") % 24,
        minute: value("minute"),
        second: value("second"),
    };
}

function offsetMs(instant: number, timeZone: string) {
    const parts = zonedParts(new Date(instant), timeZone);
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - instant;
}

/** ISO → `<input type="datetime-local">` 的值（按指定时区，服务端与客户端结果一致）。 */
export function toDateTimeLocal(value: string | null | undefined, timeZone = COURSE_EDIT_TIMEZONE): string {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const parts = zonedParts(date, timeZone);
    return `${pad(parts.year, 4)}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`;
}

/** `<input type="datetime-local">` 的值 → ISO；空值返回 null。 */
export function fromDateTimeLocal(value: string, timeZone = COURSE_EDIT_TIMEZONE): string | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value.trim());
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    if (![year, month, day, hour, minute].every(Number.isFinite)) return null;
    const wallClock = Date.UTC(year, month - 1, day, hour, minute);
    const firstGuess = wallClock - offsetMs(wallClock, timeZone);
    const instant = wallClock - offsetMs(firstGuess, timeZone);
    return new Date(instant).toISOString();
}

export function formatDateTime(value: string | null | undefined, timeZone: string = COURSE_EDIT_TIMEZONE): string | null {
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

export function formatDate(value: string | null | undefined, timeZone: string = COURSE_EDIT_TIMEZONE): string | null {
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

export function courseStatusLabel(status: string): { label: string; tone: Tone } {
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

export function testStatusLabel(status: string | null): { label: string; tone: Tone } {
    switch (status) {
        case "passed":
            return { label: "自动测试通过", tone: "default" };
        case "failed":
            return { label: "自动测试未通过", tone: "outline" };
        case "queued":
            return { label: "排队中", tone: "secondary" };
        case "running":
            return { label: "测试执行中", tone: "secondary" };
        case "timeout":
            return { label: "运行超时", tone: "destructive" };
        case "resource_limit":
            return { label: "超出资源限制", tone: "destructive" };
        case "system_failure":
            return { label: "平台故障", tone: "destructive" };
        default:
            return { label: "等待自动测试", tone: "secondary" };
    }
}

export function submissionStatusLabel(status: string): { label: string; tone: Tone } {
    switch (status) {
        case "queued":
            return { label: "排队中", tone: "secondary" };
        case "running":
            return { label: "执行中", tone: "secondary" };
        case "completed":
            return { label: "自动测试完成", tone: "default" };
        case "system_failure":
            return { label: "平台故障", tone: "destructive" };
        default:
            return { label: status, tone: "outline" };
    }
}

export function decisionLabel(decision: string | null): { label: string; tone: Tone } {
    if (decision === "passed") return { label: "审核通过", tone: "default" };
    if (decision === "needs_revision") return { label: "需要修改", tone: "destructive" };
    return { label: "待审核", tone: "secondary" };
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

export function stringify(value: unknown, fallback = ""): string {
    if (value === null || value === undefined) return fallback;
    try {
        return JSON.stringify(value, null, 2);
    } catch {
        return fallback;
    }
}
