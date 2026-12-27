"use client";

import { useActionState, useId } from "react";
import { Building2, CreditCard, ReceiptText, UsersRound } from "lucide-react";

import type { OrganizationWorkbench } from "@zentrix/package-api_client/types";
import { AlertDescription } from "@zentrix/package-shadcn_ui/components/alert";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/package-shadcn_ui/components/card";
import { Field, FieldGroup, FieldLabel } from "@zentrix/package-shadcn_ui/components/field";
import { Input } from "@zentrix/package-shadcn_ui/components/input";
import { Spinner } from "@zentrix/package-shadcn_ui/components/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@zentrix/package-shadcn_ui/components/tabs";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";

import { createOrgRequestAction } from "@/app/actions/organization";

const STATUS_LABELS: Record<string, { label: string; tone: "default" | "secondary" | "outline" | "destructive" }> = {
    trial: { label: "试用中", tone: "secondary" },
    active: { label: "生效中", tone: "default" },
    paused: { label: "已暂停", tone: "outline" },
    expired: { label: "已到期", tone: "destructive" },
    cancelled: { label: "已取消", tone: "destructive" },
};
const REQUEST_STATUS: Record<string, { label: string; tone: "default" | "secondary" | "outline" | "destructive" }> = {
    pending: { label: "待处理", tone: "secondary" },
    approved: { label: "已通过", tone: "default" },
    rejected: { label: "已拒绝", tone: "destructive" },
};
const ROLE_LABELS: Record<string, string> = { student: "学员", teacher: "教师", admin: "管理员" };

function formatDateTime(value: string | null): string {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return new Intl.DateTimeFormat("zh-CN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Shanghai",
    }).format(date);
}

function SeatRequestForm({ organizationId, currentSeatLimit }: { organizationId: string; currentSeatLimit: number | null }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(createOrgRequestAction, {});
    return (
        <form action={action}>
            <FieldGroup className="gap-3">
                <input name="organizationId" type="hidden" value={organizationId} />
                <input name="kind" type="hidden" value="seat_purchase" />
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-seat-limit`}>目标席位上限</FieldLabel>
                    <Input
                        className="min-h-11"
                        defaultValue={currentSeatLimit ? currentSeatLimit + 10 : 50}
                        id={`${fieldId}-seat-limit`}
                        max={100000}
                        min={1}
                        name="requestedSeatLimit"
                        required
                        type="number"
                    />
                </Field>
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-seat-note`}>备注（可选）</FieldLabel>
                    <Input className="min-h-11" id={`${fieldId}-seat-note`} maxLength={2000} name="note" />
                </Field>
                <Button className="min-h-11 w-fit" disabled={pending} type="submit">
                    {pending ? (
                        <Spinner aria-hidden="true" data-icon="inline-start" />
                    ) : (
                        <UsersRound aria-hidden="true" data-icon="inline-start" />
                    )}
                    {pending ? "正在提交…" : "提交席位增购申请"}
                </Button>
                {state.message ? (
                    <ToastAlert
                        role={state.status === "error" ? "alert" : "status"}
                        variant={state.status === "error" ? "destructive" : undefined}>
                        <AlertDescription>{state.message}</AlertDescription>
                    </ToastAlert>
                ) : null}
            </FieldGroup>
        </form>
    );
}

function InvoiceRequestForm({ organizationId, billingContact }: { organizationId: string; billingContact: string }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(createOrgRequestAction, {});
    return (
        <form action={action}>
            <FieldGroup className="gap-3">
                <input name="organizationId" type="hidden" value={organizationId} />
                <input name="kind" type="hidden" value="invoice" />
                <div className="grid gap-3 sm:grid-cols-2">
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-invoice-title`}>发票抬头</FieldLabel>
                        <Input
                            className="min-h-11"
                            id={`${fieldId}-invoice-title`}
                            maxLength={180}
                            name="invoiceTitle"
                            required
                        />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-tax-id`}>税号（可选）</FieldLabel>
                        <Input className="min-h-11" id={`${fieldId}-tax-id`} maxLength={80} name="taxId" />
                    </Field>
                </div>
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-contact-email`}>联系邮箱</FieldLabel>
                    <Input
                        className="min-h-11"
                        defaultValue={billingContact.split(/[\s,;]+/).find((item) => item.includes("@")) ?? ""}
                        id={`${fieldId}-contact-email`}
                        maxLength={254}
                        name="contactEmail"
                        required
                        type="email"
                    />
                </Field>
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-invoice-note`}>备注（可选）</FieldLabel>
                    <Input className="min-h-11" id={`${fieldId}-invoice-note`} maxLength={2000} name="note" />
                </Field>
                <Button className="min-h-11 w-fit" disabled={pending} type="submit">
                    {pending ? (
                        <Spinner aria-hidden="true" data-icon="inline-start" />
                    ) : (
                        <ReceiptText aria-hidden="true" data-icon="inline-start" />
                    )}
                    {pending ? "正在提交…" : "提交开票申请"}
                </Button>
                {state.message ? (
                    <ToastAlert
                        role={state.status === "error" ? "alert" : "status"}
                        variant={state.status === "error" ? "destructive" : undefined}>
                        <AlertDescription>{state.message}</AlertDescription>
                    </ToastAlert>
                ) : null}
            </FieldGroup>
        </form>
    );
}

export function OrgWorkbench({ data }: { data: OrganizationWorkbench }) {
    const org = data.organization;
    if (!org) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle>尚未加入组织</CardTitle>
                    <CardDescription>当前账号没有活跃的组织成员关系，请联系管理员加入组织。</CardDescription>
                </CardHeader>
                <CardContent>
                    <p className="text-sm text-muted-foreground">
                        加入组织后，这里会展示组织席位、订阅到期日、成员与申请记录。
                    </p>
                </CardContent>
            </Card>
        );
    }
    const status = org.status ? (STATUS_LABELS[org.status] ?? { label: org.status, tone: "secondary" as const }) : null;

    return (
        <div className="flex w-full flex-col gap-6">
            <Card>
                <CardHeader>
                    <CardTitle className="flex flex-wrap items-center gap-2">
                        <Building2 aria-hidden="true" className="size-5 text-muted-foreground" />
                        {org.name}
                        {data.isManager ? <Badge variant="default">组织管理员</Badge> : <Badge variant="outline">成员</Badge>}
                        {status ? <Badge variant={status.tone}>{status.label}</Badge> : <Badge variant="outline">未订阅</Badge>}
                        {org.readOnly ? <Badge variant="outline">只读</Badge> : null}
                    </CardTitle>
                    <CardDescription>
                        席位 {org.seatsUsed} / {org.seatLimit ?? "不限"} · 账单联系人：{org.billingContact || "未填写"}
                    </CardDescription>
                </CardHeader>
            </Card>

            <Tabs className="min-w-0 gap-6" defaultValue="overview">
                <TabsList aria-label="组织工作台" className="min-h-11 w-full max-w-full flex-wrap" variant="line">
                    <TabsTrigger className="min-h-11 px-4" value="overview">
                        概况与申请
                    </TabsTrigger>
                    <TabsTrigger className="min-h-11 px-4" value="members">
                        成员（{data.members.length}）
                    </TabsTrigger>
                    <TabsTrigger className="min-h-11 px-4" value="requests">
                        申请记录（{data.requests.length}）
                    </TabsTrigger>
                </TabsList>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="overview">
                    <div className="flex flex-col gap-6">
                        <Card>
                            <CardHeader>
                                <CardTitle>订阅与席位</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <dl className="grid gap-4 sm:grid-cols-2">
                                    <div className="flex flex-col gap-1">
                                        <dt className="text-sm text-muted-foreground">当前套餐</dt>
                                        <dd className="text-sm font-medium">
                                            {org.planName ?? "未订阅"}
                                            {status ? ` · ${status.label}` : ""}
                                        </dd>
                                    </div>
                                    <div className="flex flex-col gap-1">
                                        <dt className="text-sm text-muted-foreground">到期时间</dt>
                                        <dd className="text-sm font-medium">{formatDateTime(org.currentPeriodEnd)}</dd>
                                    </div>
                                    <div className="flex flex-col gap-1">
                                        <dt className="text-sm text-muted-foreground">已用 / 上限席位</dt>
                                        <dd className="text-sm font-medium">
                                            {org.seatsUsed} / {org.seatLimit ?? "不限"}
                                        </dd>
                                    </div>
                                    <div className="flex flex-col gap-1">
                                        <dt className="text-sm text-muted-foreground">账单联系人</dt>
                                        <dd className="text-sm font-medium">{org.billingContact || "未填写"}</dd>
                                    </div>
                                </dl>
                            </CardContent>
                        </Card>

                        {data.isManager ? (
                            <>
                                <Card>
                                    <CardHeader>
                                        <CardTitle className="flex items-center gap-2">
                                            <UsersRound aria-hidden="true" className="size-4 text-muted-foreground" />
                                            席位自助增购
                                        </CardTitle>
                                        <CardDescription>提交目标席位上限，管理员确认后更新组织席位。</CardDescription>
                                    </CardHeader>
                                    <CardContent>
                                        <SeatRequestForm currentSeatLimit={org.seatLimit} organizationId={org.id} />
                                    </CardContent>
                                </Card>
                                <Card>
                                    <CardHeader>
                                        <CardTitle className="flex items-center gap-2">
                                            <CreditCard aria-hidden="true" className="size-4 text-muted-foreground" />
                                            统一开票申请
                                        </CardTitle>
                                        <CardDescription>填写抬头与联系邮箱，由管理员人工处理后联系你。</CardDescription>
                                    </CardHeader>
                                    <CardContent>
                                        <InvoiceRequestForm billingContact={org.billingContact} organizationId={org.id} />
                                    </CardContent>
                                </Card>
                            </>
                        ) : (
                            <p className="text-sm text-muted-foreground">只有组织管理员可以提交席位增购或开票申请。</p>
                        )}
                    </div>
                </TabsContent>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="members">
                    {data.members.length ? (
                        <ul className="flex flex-col divide-y rounded-xl border">
                            {data.members.map((member) => (
                                <li key={member.userId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                                    <span className="flex flex-col">
                                        <span className="text-sm font-medium">{member.displayName}</span>
                                        <span className="text-xs text-muted-foreground">{member.username}</span>
                                    </span>
                                    <span className="flex items-center gap-2">
                                        <Badge variant="outline">{ROLE_LABELS[member.role] ?? member.role}</Badge>
                                        {member.isManager ? <Badge variant="default">组织管理员</Badge> : null}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-sm text-muted-foreground">暂无成员。</p>
                    )}
                </TabsContent>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="requests">
                    {data.requests.length ? (
                        <ul className="flex flex-col gap-3">
                            {data.requests.map((request) => {
                                const requestStatus = REQUEST_STATUS[request.status] ?? {
                                    label: request.status,
                                    tone: "secondary" as const,
                                };
                                return (
                                    <li key={request.id} className="rounded-xl border p-4">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Badge variant="outline">
                                                {request.kind === "seat_purchase" ? "席位增购" : "开票申请"}
                                            </Badge>
                                            <Badge variant={requestStatus.tone}>{requestStatus.label}</Badge>
                                            <span className="text-xs text-muted-foreground">
                                                {formatDateTime(request.createdAt)}
                                            </span>
                                        </div>
                                        <p className="mt-2 text-sm">
                                            {request.kind === "seat_purchase"
                                                ? `目标席位上限：${request.requestedSeatLimit ?? "—"}`
                                                : `抬头：${request.invoiceTitle ?? "—"} · 联系邮箱：${request.contactEmail ?? "—"}${request.taxId ? ` · 税号：${request.taxId}` : ""}`}
                                        </p>
                                        {request.note ? (
                                            <p className="mt-1 text-xs text-muted-foreground">备注：{request.note}</p>
                                        ) : null}
                                        {request.resolutionNote ? (
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                处理备注：{request.resolutionNote}
                                            </p>
                                        ) : null}
                                    </li>
                                );
                            })}
                        </ul>
                    ) : (
                        <p className="text-sm text-muted-foreground">还没有提交过申请。</p>
                    )}
                </TabsContent>
            </Tabs>
        </div>
    );
}
