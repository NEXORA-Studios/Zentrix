import { Fragment } from "react";
import { UserRound, WalletCards } from "lucide-react";

import type { Entitlement } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-ui/components/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/package-ui/components/card";
import { Separator } from "@zentrix/package-ui/components/separator";

type StudentProfileProps = {
    displayName: string;
    username: string;
    entitlement: Entitlement | null;
};

const STATUS_LABELS: Record<string, { label: string; tone: "default" | "secondary" | "outline" | "destructive" }> = {
    trial: { label: "试用中", tone: "secondary" },
    active: { label: "生效中", tone: "default" },
    paused: { label: "已暂停", tone: "outline" },
    expired: { label: "已到期", tone: "destructive" },
    cancelled: { label: "已取消", tone: "destructive" },
};

function formatDateTime(value: string | null): string {
    if (!value) return "不限期";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return new Intl.DateTimeFormat("zh-CN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Shanghai",
    }).format(date);
}

export function StudentProfile({ displayName, username, entitlement }: StudentProfileProps) {
    const details = [
        { label: "姓名", value: displayName },
        { label: "用户名", value: username },
        { label: "身份", value: <Badge variant="secondary">学员</Badge> },
    ];
    const status = entitlement
        ? (STATUS_LABELS[entitlement.status] ?? { label: entitlement.status, tone: "secondary" as const })
        : null;

    return (
        <section aria-labelledby="profile-title" className="w-full px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <header className="flex flex-col gap-2">
                <h1 className="text-2xl font-semibold tracking-tight" id="profile-title">
                    个人中心
                </h1>
                <p className="text-sm leading-6 text-muted-foreground">查看你的账号信息与授权状态。</p>
            </header>

            <div className="mt-8 flex flex-col gap-6 xl:max-w-4xl">
                <Card aria-labelledby="profile-account-title" className="w-full gap-0 py-0">
                    <CardHeader className="border-b py-5">
                        <CardTitle id="profile-account-title" className="flex items-center gap-2">
                            <UserRound aria-hidden="true" className="text-muted-foreground" />
                            账号资料
                        </CardTitle>
                        <CardDescription>由管理员维护的账号信息</CardDescription>
                    </CardHeader>
                    <CardContent className="py-1">
                        <dl>
                            {details.map(({ label, value }, index) => (
                                <Fragment key={label}>
                                    {index > 0 ? <Separator /> : null}
                                    <div className="grid min-w-0 grid-cols-1 gap-2 py-4 sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-center sm:gap-6">
                                        <dt className="text-sm text-muted-foreground">{label}</dt>
                                        <dd className="min-w-0 text-sm font-medium [overflow-wrap:anywhere]">{value}</dd>
                                    </div>
                                </Fragment>
                            ))}
                        </dl>
                    </CardContent>
                </Card>

                {entitlement ? (
                    <Card aria-labelledby="profile-entitlement-title" className="w-full gap-0 py-0">
                        <CardHeader className="border-b py-5">
                            <CardTitle id="profile-entitlement-title" className="flex items-center gap-2">
                                <WalletCards aria-hidden="true" className="text-muted-foreground" />
                                授权状态
                            </CardTitle>
                            <CardDescription>由班级老师或管理员的订阅提供，无需单独付费。</CardDescription>
                        </CardHeader>
                        <CardContent className="py-1">
                            <dl>
                                {[
                                    {
                                        label: "当前套餐",
                                        value: (
                                            <span className="flex flex-wrap items-center gap-2">
                                                {entitlement.planName}
                                                {status ? <Badge variant={status.tone}>{status.label}</Badge> : null}
                                                {entitlement.readOnly ? <Badge variant="destructive">只读</Badge> : null}
                                            </span>
                                        ),
                                    },
                                    {
                                        label: "到期时间",
                                        value: `${formatDateTime(entitlement.currentPeriodEnd)}${
                                            entitlement.daysRemaining !== null ? `（剩余 ${entitlement.daysRemaining} 天）` : ""
                                        }`,
                                    },
                                    {
                                        label: "账号席位",
                                        value: `${entitlement.seatsUsed} / ${entitlement.seatLimit ?? "按合同"}`,
                                    },
                                ].map(({ label, value }, index) => (
                                    <Fragment key={label}>
                                        {index > 0 ? <Separator /> : null}
                                        <div className="grid min-w-0 grid-cols-1 gap-2 py-4 sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-center sm:gap-6">
                                            <dt className="text-sm text-muted-foreground">{label}</dt>
                                            <dd className="min-w-0 text-sm font-medium [overflow-wrap:anywhere]">{value}</dd>
                                        </div>
                                    </Fragment>
                                ))}
                            </dl>
                        </CardContent>
                    </Card>
                ) : null}
            </div>
        </section>
    );
}
