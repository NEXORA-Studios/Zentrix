import { WalletCards } from "lucide-react";

import type { Entitlement } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/package-shadcn_ui/components/card";

const STATUS_LABELS: Record<string, { label: string; tone: "default" | "secondary" | "outline" | "destructive" }> = {
    trial: { label: "试用中", tone: "secondary" },
    active: { label: "生效中", tone: "default" },
    paused: { label: "已暂停", tone: "outline" },
    expired: { label: "已到期", tone: "destructive" },
    cancelled: { label: "已取消", tone: "destructive" },
};

function formatDateTime(value: string | null): string {
    if (!value) return "长期有效";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return new Intl.DateTimeFormat("zh-CN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Shanghai",
    }).format(date);
}

function expiryNote(entitlement: Entitlement): string | null {
    if (entitlement.daysRemaining !== null) return `剩余 ${entitlement.daysRemaining} 天`;
    if (entitlement.cancelAtPeriodEnd) return "到期后不再续期";
    return null;
}

function statusNote(entitlement: Entitlement): string {
    if (!entitlement.readOnly) return "当前账号可正常使用已开通功能。";
    switch (entitlement.status) {
        case "expired":
            return "授权已到期，当前账号为只读模式。";
        case "cancelled":
            return "授权已取消，当前账号为只读模式。";
        case "paused":
            return "授权已暂停，当前账号为只读模式。";
        default:
            return "当前账号为只读模式，部分操作不可用。";
    }
}

function PlanSummary({ entitlement, status }: { entitlement: Entitlement; status: { label: string; tone: "default" | "secondary" | "outline" | "destructive" } }) {
    return (
        <div className="flex flex-col gap-2 rounded-xl border bg-muted/30 p-4">
            <p className="text-xs text-muted-foreground">当前套餐</p>
            <p className="text-base font-semibold">{entitlement.planName}</p>
            <div className="flex flex-wrap items-center gap-2">
                <Badge variant={status.tone}>{status.label}</Badge>
                {entitlement.readOnly ? <Badge variant="destructive">只读</Badge> : null}
            </div>
        </div>
    );
}

function ExpirySummary({ entitlement }: { entitlement: Entitlement }) {
    const note = expiryNote(entitlement);
    return (
        <div className="flex flex-col gap-2 rounded-xl border bg-muted/30 p-4">
            <p className="text-xs text-muted-foreground">到期时间</p>
            <p className="text-base font-semibold">{formatDateTime(entitlement.currentPeriodEnd)}</p>
            {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
        </div>
    );
}

export function EntitlementCard({ entitlement, detailed = false }: { entitlement: Entitlement; detailed?: boolean }) {
    const status = STATUS_LABELS[entitlement.status] ?? { label: entitlement.status, tone: "secondary" as const };

    return (
        <Card className="gap-0 py-0">
            <CardHeader className="border-b py-5">
                <CardTitle className="flex items-center gap-2">
                    <WalletCards aria-hidden="true" className="size-4 text-muted-foreground" />
                    授权状态
                </CardTitle>
                <CardDescription>
                    {detailed ? "当前账号的套餐、有效期与席位信息。" : "当前账号的套餐与有效期。"}
                </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 py-5">
                <div className={detailed ? "grid gap-4 sm:grid-cols-3" : "grid gap-4 sm:grid-cols-2"}>
                    <PlanSummary entitlement={entitlement} status={status} />
                    <ExpirySummary entitlement={entitlement} />
                    {detailed ? (
                        <div className="flex flex-col gap-2 rounded-xl border bg-muted/30 p-4">
                            <p className="text-xs text-muted-foreground">账号席位</p>
                            <p className="text-base font-semibold tabular-nums">
                                {entitlement.seatLimit !== null
                                    ? `${entitlement.seatsUsed} / ${entitlement.seatLimit}`
                                    : `${entitlement.seatsUsed} 个已使用`}
                            </p>
                            {entitlement.seatLimit !== null ? (
                                <p className="text-xs text-muted-foreground">已使用席位 / 席位上限</p>
                            ) : null}
                        </div>
                    ) : null}
                </div>
                <p className="text-sm text-muted-foreground">{statusNote(entitlement)}</p>
            </CardContent>
        </Card>
    );
}
