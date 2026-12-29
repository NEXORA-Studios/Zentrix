import { describeEntitlement } from "@zentrix/package-api_client/entitlement";
import type { AccountWorkspace } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";

export function EntitlementDetails({ workspace, retryHref }: { workspace: AccountWorkspace; retryHref: string }) {
    const { entitlement, kind, isManager } = workspace;
    if (kind === "platform") return <p>平台运维权限独立于个人和组织订阅。</p>;
    if (!entitlement || entitlement.status === "unavailable") {
        return (
            <p className="flex flex-wrap items-center gap-2" role="status">
                暂时无法获取授权信息。
                {entitlement?.readOnly ? <Badge variant="destructive">只读</Badge> : null}
                <a className="inline-flex min-h-11 min-w-11 items-center underline underline-offset-4" href={retryHref}>
                    重试
                </a>
            </p>
        );
    }

    const status = describeEntitlement(entitlement);
    return (
        <dl className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
                <dt className="w-20 text-muted-foreground">授权状态</dt>
                <dd className="flex flex-wrap items-center gap-2">
                    {status.planName}
                    <Badge variant={status.tone}>{status.label}</Badge>
                    {entitlement.readOnly ? <Badge variant="destructive">只读</Badge> : null}
                </dd>
            </div>
            {status.hasPlan ? (
                <div className="flex flex-wrap gap-2">
                    <dt className="w-20 text-muted-foreground">{status.expiryLabel}</dt>
                    <dd className="flex flex-wrap gap-2 tabular-nums">
                        {status.expiry}
                        {status.note ? <span className="text-muted-foreground">{status.note}</span> : null}
                    </dd>
                </div>
            ) : null}
            {isManager && status.hasPlan ? (
                <div className="flex flex-wrap gap-2">
                    <dt className="w-20 text-muted-foreground">账号席位</dt>
                    <dd className="tabular-nums">
                        {entitlement.seatStatsUnavailable
                            ? "统计暂不可用"
                            : `已使用 ${entitlement.seatsUsed} / ${entitlement.seatLimit ?? "不限"}`}
                    </dd>
                </div>
            ) : null}
        </dl>
    );
}
