"use client";

import { useActionState, useId } from "react";
import { Ban, CheckCircle2, CreditCard, WalletCards } from "lucide-react";

import type { AdminSubscriptions, Plan } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-ui/components/badge";
import { Button } from "@zentrix/package-ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/package-ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-ui/components/empty";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@zentrix/package-ui/components/field";
import { Input } from "@zentrix/package-ui/components/input";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@zentrix/package-ui/components/select";
import { Spinner } from "@zentrix/package-ui/components/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@zentrix/package-ui/components/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@zentrix/package-ui/components/tabs";
import { StatusNotice } from "@/components/form-status";
import { ModeratorItemDialog } from "@/components/moderator-item-dialog";
import { formatDateTime, roleLabel } from "@/lib/format";
import {
    cancelOrderAction,
    confirmOrderAction,
    grantSubscriptionAction,
    updateSubscriptionAction,
} from "@/app/actions/subscriptions";

const STATUS_LABELS: Record<string, { label: string; tone: "default" | "secondary" | "outline" | "destructive" }> = {
    trial: { label: "试用中", tone: "secondary" },
    active: { label: "生效中", tone: "default" },
    paused: { label: "已暂停", tone: "outline" },
    expired: { label: "已到期", tone: "destructive" },
    cancelled: { label: "已取消", tone: "destructive" },
};

const CYCLE_LABELS: Record<string, string> = {
    monthly: "按月",
    yearly: "按年",
    manual: "人工",
};

const CYCLE_ITEMS = [
    { value: "monthly", label: "按月（顺延 1 个月）" },
    { value: "yearly", label: "按年（顺延 1 年）" },
    { value: "manual", label: "人工（不自动顺延，按到期日）" },
];

const ACTION_ITEMS = [
    { value: "cancel", label: "取消（已付周期用满后转只读）" },
    { value: "pause", label: "暂停（冻结授权并保留剩余天数）" },
    { value: "resume", label: "恢复暂停的订阅" },
    { value: "expire", label: "立即到期（立刻只读）" },
];

const ORDER_STATUS: Record<string, { label: string; tone: "default" | "secondary" | "outline" | "destructive" }> = {
    pending: { label: "待确认", tone: "secondary" },
    paid: { label: "已支付", tone: "default" },
    cancelled: { label: "已取消", tone: "outline" },
};

function formatPrice(cents: number, currency: string): string {
    return `${currency} ${(cents / 100).toFixed(2)}`;
}

function GrantSubscriptionForm({ users, plans }: { users: AdminSubscriptions["users"]; plans: Plan[] }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(grantSubscriptionAction, {});

    return (
        <form action={action}>
            <FieldGroup className="gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-user`}>账号</FieldLabel>
                        <Select
                            defaultValue={users[0]?.userId}
                            items={users.map((user) => ({
                                value: user.userId,
                                label: `${user.displayName}（${user.username} · ${roleLabel(user.role)}）`,
                            }))}
                            name="userId"
                            required>
                            <SelectTrigger className="min-h-11 w-full" id={`${fieldId}-user`}>
                                <SelectValue placeholder="选择账号" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    {users.map((user) => (
                                        <SelectItem key={user.userId} value={user.userId}>
                                            {user.displayName}（{user.username} · {roleLabel(user.role)}）
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-plan`}>套餐</FieldLabel>
                        <Select
                            defaultValue="standard"
                            items={plans.map((plan) => ({ value: plan.code, label: plan.name }))}
                            name="planCode"
                            required>
                            <SelectTrigger className="min-h-11 w-full" id={`${fieldId}-plan`}>
                                <SelectValue placeholder="选择套餐" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    {plans.map((plan) => (
                                        <SelectItem key={plan.code} value={plan.code}>
                                            {plan.name}
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-cycle`}>计费周期</FieldLabel>
                        <Select defaultValue="monthly" items={CYCLE_ITEMS} name="billingCycle" required>
                            <SelectTrigger className="min-h-11 w-full" id={`${fieldId}-cycle`}>
                                <SelectValue placeholder="选择周期" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    <SelectItem value="monthly">按月（顺延 1 个月）</SelectItem>
                                    <SelectItem value="yearly">按年（顺延 1 年）</SelectItem>
                                    <SelectItem value="manual">人工（不自动顺延，按到期日）</SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-end`}>到期日（可选）</FieldLabel>
                        <Input className="min-h-11" id={`${fieldId}-end`} name="currentPeriodEnd" type="datetime-local" />
                        <FieldDescription>按北京时间；留空时按月/按年自动顺延，人工周期留空为不限期。</FieldDescription>
                    </Field>
                </div>
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-grant-reason`}>操作原因</FieldLabel>
                    <Input
                        className="min-h-11"
                        id={`${fieldId}-grant-reason`}
                        maxLength={2000}
                        name="reason"
                        placeholder="例如：线下收款后开通专业授权"
                        required
                    />
                </Field>
                <div className="flex items-center gap-3">
                    <Button className="min-h-11 w-fit" disabled={pending} type="submit">
                        {pending ? (
                            <Spinner aria-hidden="true" data-icon="inline-start" />
                        ) : (
                            <CreditCard aria-hidden="true" data-icon="inline-start" />
                        )}
                        {pending ? "正在保存…" : "授予 / 续期订阅"}
                    </Button>
                    <StatusNotice status={state.status} />
                </div>
            </FieldGroup>
        </form>
    );
}

function UpdateSubscriptionForm({ subscriptionId }: { subscriptionId: string }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(updateSubscriptionAction, {});

    return (
        <form action={action}>
            <FieldGroup className="gap-3">
                <input name="subscriptionId" type="hidden" value={subscriptionId} />
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-action`}>操作</FieldLabel>
                    <Select defaultValue="cancel" items={ACTION_ITEMS} name="action" required>
                        <SelectTrigger className="min-h-11 w-full" id={`${fieldId}-action`}>
                            <SelectValue placeholder="选择操作" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                <SelectItem value="cancel">取消（已付周期用满后转只读）</SelectItem>
                                <SelectItem value="pause">暂停（冻结授权并保留剩余天数）</SelectItem>
                                <SelectItem value="resume">恢复暂停的订阅</SelectItem>
                                <SelectItem value="expire">立即到期（立刻只读）</SelectItem>
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                </Field>
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-reason`}>操作原因</FieldLabel>
                    <Input className="min-h-11" id={`${fieldId}-reason`} maxLength={2000} name="reason" required />
                </Field>
                <Button className="min-h-11 w-fit" disabled={pending} type="submit" variant="outline">
                    {pending ? <Spinner aria-hidden="true" data-icon="inline-start" /> : null}
                    {pending ? "正在提交…" : "提交变更"}
                </Button>
                <StatusNotice status={state.status} />
            </FieldGroup>
        </form>
    );
}

function OrderActionForm({ orderId, mode }: { orderId: string; mode: "confirm" | "cancel" }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(mode === "confirm" ? confirmOrderAction : cancelOrderAction, {});
    const Icon = mode === "confirm" ? CheckCircle2 : Ban;

    return (
        <form action={action} className="flex flex-wrap items-end gap-2">
            <input name="orderId" type="hidden" value={orderId} />
            <Field className="min-w-40 flex-1 gap-1">
                <FieldLabel className="sr-only" htmlFor={`${fieldId}-order-reason`}>
                    原因
                </FieldLabel>
                <Input
                    className="min-h-9"
                    id={`${fieldId}-order-reason`}
                    maxLength={2000}
                    name="reason"
                    placeholder="操作原因"
                    required
                />
            </Field>
            <Button
                className="min-h-9"
                disabled={pending}
                size="sm"
                type="submit"
                variant={mode === "confirm" ? "default" : "destructive"}>
                {pending ? (
                    <Spinner aria-hidden="true" data-icon="inline-start" />
                ) : (
                    <Icon aria-hidden="true" data-icon="inline-start" />
                )}
                {mode === "confirm" ? "确认收款" : "取消订单"}
            </Button>
            <StatusNotice status={state.status} />
        </form>
    );
}

export function ModeratorSubscriptions({ data }: { data: AdminSubscriptions }) {
    const { plans, users, subscriptions, orders } = data;
    const pendingOrders = orders.filter((order) => order.status === "pending");

    return (
        <div className="flex w-full flex-col gap-10 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <header className="flex flex-col gap-2">
                <p className="flex items-center gap-2 text-sm font-medium text-primary">
                    <WalletCards aria-hidden="true" />
                    订阅与账单
                </p>
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">订阅与账单</h1>
                <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                    人工授予、续期、暂停或到期订阅；确认线下收款后自动开通。到期或取消后账号自动转只读。
                </p>
            </header>

            <Tabs className="min-w-0 gap-6" defaultValue="subscriptions">
                <TabsList aria-label="订阅管理" className="min-h-11 w-full max-w-full flex-wrap" variant="line">
                    <TabsTrigger className="min-h-11 px-4" value="subscriptions">
                        订阅列表
                    </TabsTrigger>
                    <TabsTrigger className="min-h-11 px-4" value="grant">
                        授予 / 续期
                    </TabsTrigger>
                    <TabsTrigger className="min-h-11 px-4" value="orders">
                        支付订单{pendingOrders.length ? `（${pendingOrders.length} 待确认）` : ""}
                    </TabsTrigger>
                </TabsList>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="grant">
                    <Card>
                        <CardHeader>
                            <CardTitle>授予 / 续期订阅</CardTitle>
                            <CardDescription>选择账号与套餐，填写操作原因。所有变更写入审计记录。</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <GrantSubscriptionForm plans={plans} users={users} />
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="subscriptions">
                    <section aria-labelledby="subscriptions-title" className="min-w-0">
                        <div className="mb-4 flex flex-col gap-1">
                            <h2 className="text-lg font-semibold" id="subscriptions-title">
                                订阅列表
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                最近 300 条订阅记录，状态按当前时间惰性判定是否到期。
                            </p>
                        </div>
                        {subscriptions.length ? (
                            <div className="rounded-xl border">
                                <Table className="min-w-[58rem]">
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>账号</TableHead>
                                            <TableHead>套餐</TableHead>
                                            <TableHead>状态</TableHead>
                                            <TableHead>周期</TableHead>
                                            <TableHead>到期时间</TableHead>
                                            <TableHead>来源</TableHead>
                                            <TableHead className="text-right">操作</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {subscriptions.map((subscription) => {
                                            const status = STATUS_LABELS[subscription.status] ?? {
                                                label: subscription.status,
                                                tone: "secondary" as const,
                                            };
                                            return (
                                                <TableRow key={subscription.id}>
                                                    <TableCell className="text-xs">
                                                        <span className="flex flex-col gap-0.5">
                                                            <span>{subscription.ownerName ?? subscription.ownerId}</span>
                                                            <span className="text-muted-foreground">
                                                                {subscription.ownerUsername ?? "—"}
                                                            </span>
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="text-xs">{subscription.planName}</TableCell>
                                                    <TableCell>
                                                        <span className="flex flex-wrap items-center gap-1">
                                                            <Badge variant={status.tone}>{status.label}</Badge>
                                                            {subscription.readOnly ? (
                                                                <Badge variant="outline">只读</Badge>
                                                            ) : null}
                                                            {subscription.cancelAtPeriodEnd ? (
                                                                <Badge variant="outline">到期后取消</Badge>
                                                            ) : null}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="text-xs">
                                                        {CYCLE_LABELS[subscription.billingCycle] ?? subscription.billingCycle}
                                                    </TableCell>
                                                    <TableCell className="text-xs text-muted-foreground">
                                                        {subscription.cancelAtPeriodEnd ? "取消续期 · " : ""}
                                                        {subscription.currentPeriodEnd
                                                            ? (formatDateTime(subscription.currentPeriodEnd) ?? "—")
                                                            : "不限期"}
                                                    </TableCell>
                                                    <TableCell className="text-xs text-muted-foreground">
                                                        {subscription.source}
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <div className="flex justify-end">
                                                            <ModeratorItemDialog
                                                                title={`管理订阅：${subscription.ownerName ?? subscription.ownerUsername ?? subscription.ownerId}`}
                                                                description="取消、暂停、恢复或立即到期订阅；操作需要填写审计原因。"
                                                                trigger="管理"
                                                                contentClassName="sm:max-w-lg"
                                                                className="h-9 min-h-0 w-fit shrink-0 justify-center gap-1.5 rounded-md border px-2.5 py-0 text-sm">
                                                                <UpdateSubscriptionForm subscriptionId={subscription.id} />
                                                            </ModeratorItemDialog>
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </div>
                        ) : (
                            <Empty className="min-h-40 rounded-xl border border-dashed">
                                <EmptyHeader>
                                    <EmptyTitle>还没有订阅记录</EmptyTitle>
                                    <EmptyDescription>使用上方表单为账号授予订阅。</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}
                    </section>
                </TabsContent>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="orders">
                    <section aria-labelledby="orders-title" className="min-w-0">
                        <div className="mb-4 flex flex-col gap-1">
                            <h2 className="text-lg font-semibold" id="orders-title">
                                支付订单
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                最近 100 条订单。
                                {pendingOrders.length ? `${pendingOrders.length} 条待确认。` : "暂无待确认订单。"}
                            </p>
                        </div>
                        {orders.length ? (
                            <div className="rounded-xl border">
                                <Table className="min-w-[52rem]">
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>创建时间</TableHead>
                                            <TableHead>用户</TableHead>
                                            <TableHead>套餐</TableHead>
                                            <TableHead>周期</TableHead>
                                            <TableHead>金额</TableHead>
                                            <TableHead>状态</TableHead>
                                            <TableHead>操作</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {orders.map((order) => {
                                            const status = ORDER_STATUS[order.status] ?? {
                                                label: order.status,
                                                tone: "secondary" as const,
                                            };
                                            return (
                                                <TableRow key={order.id}>
                                                    <TableCell className="text-xs text-muted-foreground">
                                                        {formatDateTime(order.createdAt) ?? "—"}
                                                    </TableCell>
                                                    <TableCell className="text-xs">{order.username ?? order.userId}</TableCell>
                                                    <TableCell className="text-xs">
                                                        {order.planName ?? order.planCode}
                                                    </TableCell>
                                                    <TableCell className="text-xs">
                                                        {CYCLE_LABELS[order.billingCycle] ?? order.billingCycle}
                                                    </TableCell>
                                                    <TableCell className="text-xs tabular-nums">
                                                        {formatPrice(order.amountCents, order.currency)}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant={status.tone}>{status.label}</Badge>
                                                    </TableCell>
                                                    <TableCell>
                                                        {order.status === "pending" ? (
                                                            <div className="flex flex-col gap-2">
                                                                <OrderActionForm mode="confirm" orderId={order.id} />
                                                                <OrderActionForm mode="cancel" orderId={order.id} />
                                                            </div>
                                                        ) : (
                                                            <span className="text-xs text-muted-foreground">
                                                                {order.paidAt
                                                                    ? `支付于 ${formatDateTime(order.paidAt) ?? "—"}`
                                                                    : "—"}
                                                            </span>
                                                        )}
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </div>
                        ) : (
                            <Empty className="min-h-40 rounded-xl border border-dashed">
                                <EmptyHeader>
                                    <EmptyTitle>还没有订单</EmptyTitle>
                                    <EmptyDescription>用户在教师端提交升级订单后会显示在这里。</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}
                    </section>
                </TabsContent>
            </Tabs>
        </div>
    );
}
