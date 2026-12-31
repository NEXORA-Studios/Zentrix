import { workspacePath } from "@zentrix/package-api_client/workspace-path";
import { formatDateTime } from "@zentrix/package-api_client/format";
import type { AccountWorkspace, Entitlement } from "./types";

// Pass only the labels needed by the sidebar across the server/client boundary.
export function workspaceOptions(directory: AccountWorkspace[], portal: "teacher" | "student" | "admin") {
    return directory.flatMap(({ id, kind, name, portals, entitlement, isManager }) => {
        if (kind === "platform" || !portals.includes(portal)) return [];
        if (portal === "admin" && (kind !== "organization" || !isManager)) return [];
        const info = entitlement && describeEntitlement(entitlement);
        const subtitle =
            info?.hasPlan && info.planName
                ? [info.planName, entitlement?.readOnly ? "只读" : null].filter(Boolean).join(" · ")
                : (info?.label ?? "授权暂不可用");
        return [{ id, name, subtitle, href: workspacePath("", id) }];
    });
}

const statuses = {
    unsubscribed: { label: "未开通", tone: "secondary", reason: "当前账号尚未开通授权" },
    unavailable: { label: "暂时无法获取", tone: "secondary", reason: "暂时无法获取授权信息，请稍后重试" },
    trial: { label: "试用中", tone: "secondary", reason: "" },
    active: { label: "生效中", tone: "default", reason: "" },
    paused: { label: "已暂停", tone: "outline", reason: "授权已暂停" },
    expired: { label: "已到期", tone: "destructive", reason: "授权已到期" },
    cancelled: { label: "已取消", tone: "destructive", reason: "授权已取消" },
} as const;

export type SubscriptionStatusTone = "default" | "secondary" | "outline" | "destructive";

export function subscriptionStatusLabel(status: string): { label: string; tone: SubscriptionStatusTone } {
    const entry = statuses[status as keyof typeof statuses];
    return entry ? { label: entry.label, tone: entry.tone } : { label: status, tone: "secondary" };
}

function effectiveStatus({ subscriptionId, status }: Entitlement) {
    // Older APIs returned expired with no subscription for an empty account.
    return !subscriptionId && status === "expired" ? "unsubscribed" : status;
}

export function workspaceDisabledReason(value: Entitlement | Entitlement["status"] | null | undefined) {
    const status = typeof value === "string" ? value : value ? effectiveStatus(value) : "unavailable";
    return status === "unsubscribed" ? "当前工作空间尚未开通授权" : statuses[status].reason;
}

export function describeEntitlement(entitlement: Entitlement) {
    const { subscriptionId, currentPeriodEnd, daysRemaining, readOnly } = entitlement;
    const status = effectiveStatus(entitlement);
    const hasPlan = status !== "unsubscribed" && status !== "unavailable";
    const live = !readOnly && (status === "active" || status === "trial");
    const paused = status === "paused";
    const remaining = daysRemaining === null ? "—" : `${daysRemaining} 天`;
    let expiry = "—";
    if (paused) expiry = remaining;
    else if (live && status === "active" && subscriptionId && currentPeriodEnd === null) expiry = "长期有效";
    else if (hasPlan && status !== "cancelled" && currentPeriodEnd && Number.isFinite(Date.parse(currentPeriodEnd))) {
        expiry = formatDateTime(currentPeriodEnd) ?? "—";
    }
    return {
        ...statuses[status],
        hasPlan,
        planName: hasPlan ? entitlement.planName : status === "unsubscribed" ? "暂无套餐" : "—",
        expiryLabel: paused ? "剩余有效期" : "到期时间",
        expiry,
        note:
            live && daysRemaining !== null
                ? `剩余 ${remaining}`
                : live && entitlement.cancelAtPeriodEnd
                  ? "到期后不再续期"
                  : null,
    };
}
