"use client";

import { useActionState, useId } from "react";
import { Building2, Plus, UserMinus, UserPlus } from "lucide-react";

import type { AdminOrganizations, Plan } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-ui/components/badge";
import { Button } from "@zentrix/package-ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/package-ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-ui/components/empty";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@zentrix/package-ui/components/field";
import { Input } from "@zentrix/package-ui/components/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@zentrix/package-ui/components/select";
import { Spinner } from "@zentrix/package-ui/components/spinner";
import { StatusNotice } from "@/components/form-status";
import { ModeratorItemDialog } from "@/components/moderator-item-dialog";
import { formatDateTime, roleLabel } from "@/lib/format";
import {
    grantOrgSubscriptionAction,
    resolveOrganizationRequestAction,
    saveOrganizationAction,
    setOrganizationManagerAction,
    setOrganizationMemberAction,
} from "@/app/actions/organizations";

type Org = AdminOrganizations["organizations"][number];
type User = AdminOrganizations["users"][number];

const STATUS_LABELS: Record<string, { label: string; tone: "default" | "secondary" | "outline" | "destructive" }> = {
    trial: { label: "试用中", tone: "secondary" },
    active: { label: "生效中", tone: "default" },
    paused: { label: "已暂停", tone: "outline" },
    expired: { label: "已到期", tone: "destructive" },
    cancelled: { label: "已取消", tone: "destructive" },
};
const CYCLE_LABELS: Record<string, string> = { monthly: "按月", yearly: "按年", manual: "人工" };
const CYCLE_ITEMS = [
    { value: "monthly", label: "按月（顺延 1 个月）" },
    { value: "yearly", label: "按年（顺延 1 年）" },
    { value: "manual", label: "人工（按到期日）" },
];

function OrganizationForm({ organization }: { organization?: Org }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(saveOrganizationAction, {});
    return (
        <form action={action}>
            <FieldGroup className="gap-3">
                {organization ? <input name="organizationId" type="hidden" value={organization.id} /> : null}
                <div className="grid gap-3 sm:grid-cols-2">
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-name`}>组织名称</FieldLabel>
                        <Input
                            className="min-h-11"
                            defaultValue={organization?.name}
                            id={`${fieldId}-name`}
                            maxLength={120}
                            name="name"
                            required
                        />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-seats`}>席位上限（留空不限）</FieldLabel>
                        <Input
                            className="min-h-11"
                            defaultValue={organization?.seatLimit ?? ""}
                            id={`${fieldId}-seats`}
                            min={1}
                            name="seatLimit"
                            placeholder="例如：50"
                            type="number"
                        />
                    </Field>
                </div>
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-contact`}>账单联系人</FieldLabel>
                    <Input
                        className="min-h-11"
                        defaultValue={organization?.billingContact ?? ""}
                        id={`${fieldId}-contact`}
                        maxLength={200}
                        name="billingContact"
                        placeholder="邮箱或姓名，人工开票时使用"
                    />
                </Field>
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-reason`}>操作原因</FieldLabel>
                    <Input className="min-h-11" id={`${fieldId}-reason`} maxLength={2000} name="reason" required />
                </Field>
                <div className="flex items-center gap-3">
                    <Button className="min-h-11 w-fit" disabled={pending} type="submit">
                        {pending ? <Spinner aria-hidden="true" data-icon="inline-start" /> : null}
                        {pending ? "正在保存…" : organization ? "保存组织" : "创建组织"}
                    </Button>
                    <StatusNotice status={state.status} />
                </div>
            </FieldGroup>
        </form>
    );
}

function MemberForm({ orgId, users, assign }: { orgId: string; users: User[]; assign: boolean }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(setOrganizationMemberAction, {});
    const options = users.filter((user) => (assign ? user.status === "active" : true));
    if (!options.length) return <p className="text-sm text-muted-foreground">暂无可选账号</p>;
    return (
        <form action={action}>
            <FieldGroup className="gap-3">
                <input name="organizationId" type="hidden" value={orgId} />
                <input name="assign" type="hidden" value={assign ? "true" : "false"} />
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-user`}>{assign ? "添加成员" : "移除成员"}</FieldLabel>
                    <Select
                        defaultValue={options[0]?.userId}
                        items={options.map((user) => ({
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
                                {options.map((user) => (
                                    <SelectItem key={user.userId} value={user.userId}>
                                        {user.displayName}（{user.username} · {roleLabel(user.role)}）
                                    </SelectItem>
                                ))}
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                </Field>
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-reason`}>操作原因</FieldLabel>
                    <Input className="min-h-11" id={`${fieldId}-reason`} maxLength={2000} name="reason" required />
                </Field>
                <Button className="min-h-11 w-fit" disabled={pending} type="submit" variant={assign ? "default" : "outline"}>
                    {pending ? (
                        <Spinner aria-hidden="true" data-icon="inline-start" />
                    ) : assign ? (
                        <UserPlus aria-hidden="true" data-icon="inline-start" />
                    ) : (
                        <UserMinus aria-hidden="true" data-icon="inline-start" />
                    )}
                    {pending ? "正在提交…" : assign ? "添加成员" : "移除成员"}
                </Button>
                <StatusNotice status={state.status} />
            </FieldGroup>
        </form>
    );
}

function GrantOrgSubscriptionForm({ orgId, plans }: { orgId: string; plans: Plan[] }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(grantOrgSubscriptionAction, {});
    const orgPlans = plans.filter((plan) => plan.code.startsWith("org_"));
    return (
        <form action={action}>
            <FieldGroup className="gap-3">
                <input name="organizationId" type="hidden" value={orgId} />
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-plan`}>组织套餐</FieldLabel>
                    <Select
                        defaultValue={orgPlans[0]?.code}
                        items={orgPlans.map((plan) => ({ value: plan.code, label: plan.name }))}
                        name="planCode"
                        required>
                        <SelectTrigger className="min-h-11 w-full" id={`${fieldId}-plan`}>
                            <SelectValue placeholder="选择套餐" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                {orgPlans.map((plan) => (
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
                    <Select defaultValue="manual" items={CYCLE_ITEMS} name="billingCycle" required>
                        <SelectTrigger className="min-h-11 w-full" id={`${fieldId}-cycle`}>
                            <SelectValue placeholder="选择周期" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                {CYCLE_ITEMS.map((item) => (
                                    <SelectItem key={item.value} value={item.value}>
                                        {item.label}
                                    </SelectItem>
                                ))}
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                </Field>
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-end`}>到期日（可选，北京时间）</FieldLabel>
                    <Input className="min-h-11" id={`${fieldId}-end`} name="currentPeriodEnd" type="datetime-local" />
                    <FieldDescription>留空时人工周期为不限期，按月/按年自动顺延。</FieldDescription>
                </Field>
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-reason`}>操作原因</FieldLabel>
                    <Input className="min-h-11" id={`${fieldId}-reason`} maxLength={2000} name="reason" required />
                </Field>
                <Button className="min-h-11 w-fit" disabled={pending} type="submit">
                    {pending ? <Spinner aria-hidden="true" data-icon="inline-start" /> : null}
                    {pending ? "正在保存…" : "授予 / 续期组织订阅"}
                </Button>
                <StatusNotice status={state.status} />
            </FieldGroup>
        </form>
    );
}

function ManagerForm({ orgId, members }: { orgId: string; members: Org["members"] }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(setOrganizationManagerAction, {});
    if (!members.length) return null;
    return (
        <form action={action}>
            <FieldGroup className="gap-3">
                <input name="organizationId" type="hidden" value={orgId} />
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-manager-user`}>组织管理员设置</FieldLabel>
                    <Select
                        defaultValue={members[0]?.userId}
                        items={members.map((member) => ({
                            value: member.userId,
                            label: `${member.displayName}（${member.username}${member.isManager ? " · 当前管理员" : ""}）`,
                        }))}
                        name="userId"
                        required>
                        <SelectTrigger className="min-h-11 w-full" id={`${fieldId}-manager-user`}>
                            <SelectValue placeholder="选择成员" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                {members.map((member) => (
                                    <SelectItem key={member.userId} value={member.userId}>
                                        {member.displayName}（{member.username}
                                        {member.isManager ? " · 当前管理员" : ""}）
                                    </SelectItem>
                                ))}
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                </Field>
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-manager-flag`}>是否设为组织管理员</FieldLabel>
                    <Select
                        defaultValue="true"
                        items={[
                            { value: "true", label: "设为组织管理员" },
                            { value: "false", label: "取消组织管理员" },
                        ]}
                        name="isManager"
                        required>
                        <SelectTrigger className="min-h-11 w-full" id={`${fieldId}-manager-flag`}>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                <SelectItem value="true">设为组织管理员</SelectItem>
                                <SelectItem value="false">取消组织管理员</SelectItem>
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                </Field>
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-manager-reason`}>操作原因</FieldLabel>
                    <Input className="min-h-11" id={`${fieldId}-manager-reason`} maxLength={2000} name="reason" required />
                </Field>
                <Button className="min-h-11 w-fit" disabled={pending} type="submit" variant="outline">
                    {pending ? <Spinner aria-hidden="true" data-icon="inline-start" /> : null}
                    {pending ? "正在保存…" : "保存组织管理员"}
                </Button>
                <StatusNotice status={state.status} />
            </FieldGroup>
        </form>
    );
}

function RequestStatusBadge({ status }: { status: string }) {
    if (status === "approved") return <Badge variant="default">已通过</Badge>;
    if (status === "rejected") return <Badge variant="destructive">已拒绝</Badge>;
    return <Badge variant="secondary">待处理</Badge>;
}

function ResolveRequestForm({ requestId }: { requestId: string }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(resolveOrganizationRequestAction, {});
    return (
        <form action={action}>
            <FieldGroup className="gap-2">
                <input name="requestId" type="hidden" value={requestId} />
                <div className="grid gap-2 sm:grid-cols-[10rem_minmax(0,1fr)_auto] sm:items-end">
                    <Field>
                        <FieldLabel className="sr-only" htmlFor={`${fieldId}-approve`}>
                            审批结果
                        </FieldLabel>
                        <Select
                            defaultValue="true"
                            items={[
                                { value: "true", label: "通过" },
                                { value: "false", label: "拒绝" },
                            ]}
                            name="approve">
                            <SelectTrigger className="min-h-9 w-full" id={`${fieldId}-approve`}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    <SelectItem value="true">通过</SelectItem>
                                    <SelectItem value="false">拒绝</SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </Field>
                    <Field>
                        <FieldLabel className="sr-only" htmlFor={`${fieldId}-note`}>
                            处理备注
                        </FieldLabel>
                        <Input
                            className="min-h-9"
                            id={`${fieldId}-note`}
                            maxLength={2000}
                            name="note"
                            placeholder="处理备注（可选）"
                        />
                    </Field>
                    <Button className="min-h-9" disabled={pending} size="sm" type="submit">
                        {pending ? <Spinner aria-hidden="true" data-icon="inline-start" /> : null}
                        {pending ? "处理中…" : "提交审批"}
                    </Button>
                </div>
                <StatusNotice status={state.status} />
            </FieldGroup>
        </form>
    );
}

export function ModeratorOrganizations({ data }: { data: AdminOrganizations }) {
    const { organizations, plans, users } = data;
    return (
        <div className="flex w-full flex-col gap-10 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <header className="flex flex-col gap-2">
                <p className="flex items-center gap-2 text-sm font-medium text-primary">
                    <Building2 aria-hidden="true" />
                    组织管理
                </p>
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">组织</h1>
                <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                    为学校、机构维护组织席位与订阅。成员默认占用组织席位；组织订阅生效期间个人订阅暂停并在离组后恢复。
                </p>
            </header>

            <Card>
                <CardHeader>
                    <CardTitle>新建组织</CardTitle>
                    <CardDescription>设置名称、席位上限与账单联系人；所有变更写入审计。</CardDescription>
                </CardHeader>
                <CardContent>
                    <OrganizationForm />
                </CardContent>
            </Card>

            {organizations.length ? (
                <div className="flex flex-col gap-5">
                    {organizations.map((org) => {
                        const status = org.subscription
                            ? (STATUS_LABELS[org.subscription.status] ?? {
                                  label: org.subscription.status,
                                  tone: "secondary" as const,
                              })
                            : null;
                        return (
                            <Card key={org.id}>
                                <CardHeader>
                                    <CardTitle className="flex flex-wrap items-center gap-2">
                                        {org.name}
                                        {org.subscription ? (
                                            <Badge variant={status?.tone ?? "secondary"}>{status?.label}</Badge>
                                        ) : (
                                            <Badge variant="outline">未订阅</Badge>
                                        )}
                                        {org.subscription?.readOnly ? <Badge variant="outline">只读</Badge> : null}
                                    </CardTitle>
                                    <CardDescription>
                                        席位 {org.seatsUsed} / {org.seatLimit ?? "不限"} · 账单联系人：
                                        {org.billingContact || "未填写"}
                                        {org.subscription
                                            ? ` · ${org.subscription.planName} · ${CYCLE_LABELS[org.subscription.billingCycle] ?? org.subscription.billingCycle} · 到期：${
                                                  org.subscription.currentPeriodEnd
                                                      ? (formatDateTime(org.subscription.currentPeriodEnd) ?? "—")
                                                      : "不限期"
                                              }`
                                            : ""}
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="flex flex-col gap-4">
                                    <div className="flex flex-wrap gap-2">
                                        <ModeratorItemDialog
                                            title={`编辑组织：${org.name}`}
                                            description="修改组织名称、席位上限与账单联系人。"
                                            trigger="编辑组织"
                                            className="h-9 min-h-0 w-fit shrink-0 justify-center gap-1.5 rounded-md border px-2.5 py-0 text-sm">
                                            <OrganizationForm organization={org} />
                                        </ModeratorItemDialog>
                                        <ModeratorItemDialog
                                            title={`管理成员：${org.name}`}
                                            description="添加或移除组织成员；占用/释放组织席位并同步订阅优先级。"
                                            trigger="管理成员"
                                            contentClassName="sm:max-w-lg"
                                            className="h-9 min-h-0 w-fit shrink-0 justify-center gap-1.5 rounded-md border px-2.5 py-0 text-sm">
                                            <div className="flex flex-col gap-6">
                                                <MemberForm assign orgId={org.id} users={users} />
                                                {org.members.length ? (
                                                    <MemberForm assign={false} orgId={org.id} users={org.members} />
                                                ) : null}
                                                <ManagerForm orgId={org.id} members={org.members} />
                                            </div>
                                        </ModeratorItemDialog>
                                        <ModeratorItemDialog
                                            title={`组织订阅：${org.name}`}
                                            description="授予或续期组织订阅；生效后成员个人订阅自动暂停。"
                                            trigger="组织订阅"
                                            contentClassName="sm:max-w-lg"
                                            className="h-9 min-h-0 w-fit shrink-0 justify-center gap-1.5 rounded-md border px-2.5 py-0 text-sm">
                                            <GrantOrgSubscriptionForm orgId={org.id} plans={plans} />
                                        </ModeratorItemDialog>
                                    </div>
                                    {org.members.length ? (
                                        <ul className="flex flex-wrap gap-2">
                                            {org.members.map((member) => (
                                                <li key={member.userId}>
                                                    <Badge variant={member.isManager ? "default" : "secondary"}>
                                                        {member.displayName}（{member.username} · {roleLabel(member.role)}
                                                        {member.isManager ? " · 组织管理员" : ""}）
                                                    </Badge>
                                                </li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <p className="text-sm text-muted-foreground">暂无成员。</p>
                                    )}
                                </CardContent>
                            </Card>
                        );
                    })}
                </div>
            ) : (
                <Empty className="min-h-40 rounded-xl border border-dashed">
                    <EmptyHeader>
                        <EmptyTitle>还没有组织</EmptyTitle>
                        <EmptyDescription>使用上方表单创建第一个组织。</EmptyDescription>
                    </EmptyHeader>
                </Empty>
            )}

            <section aria-labelledby="org-requests-title" className="min-w-0 border-t pt-8">
                <div className="mb-4 flex flex-col gap-1">
                    <h2 className="text-lg font-semibold" id="org-requests-title">
                        组织申请
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        组织管理员提交的席位增购与统一开票申请；通过席位增购会更新组织席位上限。
                    </p>
                </div>
                {data.requests.length ? (
                    <ul className="flex flex-col gap-3">
                        {data.requests.map((request) => {
                            const org = organizations.find((item) => item.id === request.organizationId);
                            return (
                                <li key={request.id} className="rounded-xl border p-4">
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div className="flex min-w-0 flex-col gap-1">
                                            <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                                                {org?.name ?? request.organizationId}
                                                <Badge variant="outline">
                                                    {request.kind === "seat_purchase" ? "席位增购" : "开票申请"}
                                                </Badge>
                                                <RequestStatusBadge status={request.status} />
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                提交人：{request.requestedByName ?? "—"} ·{" "}
                                                {formatDateTime(request.createdAt) ?? "—"}
                                            </p>
                                            <p className="text-sm">
                                                {request.kind === "seat_purchase"
                                                    ? `目标席位上限：${request.requestedSeatLimit ?? "—"}`
                                                    : `抬头：${request.invoiceTitle ?? "—"} · 税号：${request.taxId || "—"} · 邮箱：${request.contactEmail ?? "—"}`}
                                            </p>
                                            {request.note ? (
                                                <p className="text-xs text-muted-foreground">备注：{request.note}</p>
                                            ) : null}
                                            {request.resolutionNote ? (
                                                <p className="text-xs text-muted-foreground">
                                                    处理备注：{request.resolutionNote}
                                                </p>
                                            ) : null}
                                        </div>
                                    </div>
                                    {request.status === "pending" ? (
                                        <div className="mt-3 border-t pt-3">
                                            <ResolveRequestForm requestId={request.id} />
                                        </div>
                                    ) : null}
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <Empty className="min-h-32 rounded-xl border border-dashed">
                        <EmptyHeader>
                            <EmptyTitle>暂无组织申请</EmptyTitle>
                            <EmptyDescription>组织管理员在组织工作台提交申请后会显示在这里。</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                )}
            </section>
        </div>
    );
}
