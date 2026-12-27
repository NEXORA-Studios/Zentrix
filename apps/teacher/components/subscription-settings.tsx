"use client";

import { useActionState, useId } from "react";
import { AlertTriangle, CheckCircle2, CreditCard, ReceiptText } from "lucide-react";

import type { Entitlement, PaymentOrder, Plan } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/package-shadcn_ui/components/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@zentrix/package-shadcn_ui/components/field";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@zentrix/package-shadcn_ui/components/select";
import { Spinner } from "@zentrix/package-shadcn_ui/components/spinner";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription } from "@zentrix/package-shadcn_ui/components/alert";
import { createOrderAction } from "@/app/actions/subscriptions";
import { formatDateTime } from "@/lib/format";

const STATUS_LABELS: Record<string, { label: string; tone: "default" | "secondary" | "outline" | "destructive" }> = {
    trial: { label: "试用中", tone: "secondary" },
    active: { label: "生效中", tone: "default" },
    paused: { label: "已暂停", tone: "outline" },
    expired: { label: "已到期", tone: "destructive" },
    cancelled: { label: "已取消", tone: "destructive" },
};

const CYCLE_LABELS: Record<string, string> = { monthly: "按月", yearly: "按年", manual: "人工" };
const ORDER_STATUS: Record<string, string> = { pending: "待确认", paid: "已支付", cancelled: "已取消" };

function formatPrice(cents: number | null, currency: string): string {
    if (cents === null) return "按账号数报价";
    return `${currency === "CNY" ? "¥" : `${currency} `}${(cents / 100).toLocaleString("zh-CN")}`;
}

function CreateOrderForm({ plans }: { plans: Plan[] }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(createOrderAction, {});
    const purchasable = plans.filter((plan) => plan.priceMonthlyCents !== null || plan.priceYearlyCents !== null);
    const defaultValue = purchasable[0]?.code ?? "";

    return (
        <form action={action}>
            <FieldGroup className="gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-plan`}>选择套餐</FieldLabel>
                        <Select
                            defaultValue={defaultValue}
                            items={purchasable.map((plan) => ({
                                value: plan.code,
                                label: `${plan.name} · 月 ${formatPrice(plan.priceMonthlyCents, plan.currency)}`,
                            }))}
                            name="planCode"
                            required>
                            <SelectTrigger className="min-h-11 w-full" id={`${fieldId}-plan`}>
                                <SelectValue placeholder="选择套餐" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    {purchasable.map((plan) => (
                                        <SelectItem key={plan.code} value={plan.code}>
                                            {plan.name} · 月 {formatPrice(plan.priceMonthlyCents, plan.currency)}
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-cycle`}>付款周期</FieldLabel>
                        <Select
                            defaultValue="monthly"
                            items={[
                                { value: "monthly", label: "按月（随时可停，已付周期用满）" },
                                { value: "yearly", label: "按年（按 10 个月收，到期不自动续）" },
                            ]}
                            name="billingCycle"
                            required>
                            <SelectTrigger className="min-h-11 w-full" id={`${fieldId}-cycle`}>
                                <SelectValue placeholder="选择周期" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    <SelectItem value="monthly">按月（随时可停，已付周期用满）</SelectItem>
                                    <SelectItem value="yearly">按年（按 10 个月收，到期不自动续）</SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </Field>
                </div>
                <FieldDescription>
                    价格含税，不支持退款。本期由管理员人工确认收款后开通，不保存支付方式、不自动扣费。
                </FieldDescription>
                <Button className="min-h-11 w-fit" disabled={pending || !defaultValue} type="submit">
                    {pending ? (
                        <Spinner aria-hidden="true" data-icon="inline-start" />
                    ) : (
                        <CreditCard aria-hidden="true" data-icon="inline-start" />
                    )}
                    {pending ? "正在创建订单…" : "提交订阅订单"}
                </Button>
                {state.status === "error" ? (
                    <ToastAlert role="alert" variant="destructive">
                        <AlertTriangle aria-hidden="true" />
                        <AlertDescription>订单创建失败，请稍后重试或联系管理员。</AlertDescription>
                    </ToastAlert>
                ) : null}
                {state.status === "saved" ? (
                    <ToastAlert role="status">
                        <CheckCircle2 aria-hidden="true" />
                        <AlertDescription>{state.instructions ?? "订单已创建，请联系管理员确认付款。"}</AlertDescription>
                    </ToastAlert>
                ) : null}
            </FieldGroup>
        </form>
    );
}

export function SubscriptionSettings({
    entitlement,
    plans,
    orders,
}: {
    entitlement: Entitlement;
    plans: Plan[];
    orders: PaymentOrder[];
}) {
    const status = STATUS_LABELS[entitlement.status] ?? {
        label: entitlement.status,
        tone: "secondary" as const,
    };

    return (
        <Card aria-labelledby="subscription-title" className="gap-0 py-0">
            <CardHeader className="border-b py-5">
                <CardTitle className="flex items-center gap-2" id="subscription-title">
                    <ReceiptText aria-hidden="true" className="text-muted-foreground" />
                    订阅与授权
                </CardTitle>
                <CardDescription>订阅针对整个平台，账号可同时拥有学员、教师、管理员身份，不按角色重复收费。</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-6 py-5">
                <dl className="grid gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                        <dt className="text-sm text-muted-foreground">当前套餐</dt>
                        <dd className="flex flex-wrap items-center gap-2 text-sm font-medium">
                            {entitlement.planName}
                            <Badge variant={status.tone}>{status.label}</Badge>
                            {entitlement.readOnly ? <Badge variant="destructive">只读</Badge> : null}
                        </dd>
                    </div>
                    <div className="flex flex-col gap-1">
                        <dt className="text-sm text-muted-foreground">到期时间</dt>
                        <dd className="text-sm font-medium">
                            {entitlement.currentPeriodEnd ? (formatDateTime(entitlement.currentPeriodEnd) ?? "—") : "不限期"}
                            {entitlement.daysRemaining !== null ? ` · 剩余 ${entitlement.daysRemaining} 天` : ""}
                            {entitlement.cancelAtPeriodEnd ? "（到期后取消续期）" : ""}
                        </dd>
                    </div>
                    <div className="flex flex-col gap-1">
                        <dt className="text-sm text-muted-foreground">计费周期</dt>
                        <dd className="text-sm font-medium">
                            {CYCLE_LABELS[entitlement.billingCycle] ?? entitlement.billingCycle}
                        </dd>
                    </div>
                    <div className="flex flex-col gap-1">
                        <dt className="text-sm text-muted-foreground">账号席位</dt>
                        <dd className="text-sm font-medium">
                            {entitlement.seatsUsed} / {entitlement.seatLimit ?? "按合同"}
                        </dd>
                    </div>
                </dl>

                {entitlement.readOnly ? (
                    <ToastAlert role="status" variant="destructive">
                        <AlertTriangle aria-hidden="true" />
                        <AlertDescription>
                            订阅已到期或已暂停，当前账号为只读模式：可查看既有内容，不能新建、编辑、提交或运行。请联系管理员续期：
                            <a className="underline" href="mailto:1913532130@qq.com">
                                1913532130@qq.com
                            </a>
                        </AlertDescription>
                    </ToastAlert>
                ) : entitlement.daysRemaining !== null && entitlement.daysRemaining <= 7 ? (
                    <ToastAlert role="status">
                        <AlertTriangle aria-hidden="true" />
                        <AlertDescription>
                            {entitlement.status === "trial" ? "试用" : "订阅"}将在 {entitlement.daysRemaining}{" "}
                            天后到期，到期后转为只读。
                        </AlertDescription>
                    </ToastAlert>
                ) : null}

                <div className="flex flex-col gap-3 border-t pt-5">
                    <div>
                        <h3 className="text-sm font-medium">升级或续期</h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                            提交订单后由管理员人工确认收款并开通；续期会从当前到期日顺延。
                        </p>
                    </div>
                    <CreateOrderForm plans={plans} />
                </div>

                {orders.length ? (
                    <div className="flex flex-col gap-2 border-t pt-5">
                        <h3 className="text-sm font-medium">最近订单</h3>
                        <ul className="divide-y rounded-lg border text-sm">
                            {orders.slice(0, 8).map((order) => (
                                <li key={order.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                                    <span className="flex flex-col">
                                        <span>
                                            {order.planName ?? order.planCode} ·{" "}
                                            {CYCLE_LABELS[order.billingCycle] ?? order.billingCycle}
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                            {formatDateTime(order.createdAt) ?? "—"} ·{" "}
                                            {ORDER_STATUS[order.status] ?? order.status}
                                        </span>
                                    </span>
                                    <span className="text-sm tabular-nums">
                                        {formatPrice(order.amountCents, order.currency)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                ) : null}
            </CardContent>
        </Card>
    );
}
