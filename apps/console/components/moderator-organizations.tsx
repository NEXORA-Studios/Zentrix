"use client";

import { useActionState, useEffect, useId, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Building2, Plus, Trash2 } from "lucide-react";

import type { AdminOrganizations, Plan } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-ui/components/badge";
import { Button, buttonVariants } from "@zentrix/package-ui/components/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@zentrix/package-ui/components/dialog";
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
import { accountStatusLabel, formatDateTime, roleLabel } from "@/lib/format";
import {
    grantOrgSubscriptionAction,
    resolveOrganizationRequestAction,
    saveOrganizationAction,
    setOrganizationManagerAction,
    setOrganizationMemberAction,
} from "@/app/actions/organizations";

type Org = AdminOrganizations["organizations"][number];
type OrgMember = Org["members"][number];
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

function organizationMemberCounts(org: Org) {
    let students = 0;
    let teachers = 0;
    let managers = 0;
    let others = 0;
    for (const member of org.members) {
        if (member.isManager) managers += 1;
        else if (member.role === "student") students += 1;
        else if (member.role === "teacher") teachers += 1;
        else others += 1;
    }
    return { students, teachers, managers, others };
}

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
                        {pending ? "正在保存…" : organization ? "保存信息" : "创建组织"}
                    </Button>
                    <StatusNotice status={state.status} />
                </div>
            </FieldGroup>
        </form>
    );
}

function AddOrganizationMemberDialog({ organization, users }: { organization: Org; users: User[] }) {
    const fieldId = useId();
    const [open, setOpen] = useState(false);
    const [selected, setSelected] = useState("");
    const [state, action, pending] = useActionState(setOrganizationMemberAction, {});
    const options = users.filter(
        (user) => user.status === "active" && !organization.members.some((member) => member.userId === user.userId)
    );

    useEffect(() => {
        if (state.status === "saved") {
            setOpen(false);
            setSelected("");
        }
    }, [state.status]);

    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                setOpen(nextOpen);
                if (!nextOpen) setSelected("");
            }}>
            <DialogTrigger render={<Button className="min-h-11" />}>
                <Plus aria-hidden="true" data-icon="inline-start" />
                添加成员
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>添加组织成员</DialogTitle>
                    <DialogDescription>
                        从平台账号中选择教师或学员加入「{organization.name}」；成员会占用一个组织席位。
                    </DialogDescription>
                </DialogHeader>
                {options.length ? (
                    <form action={action} className="flex flex-col gap-4">
                        <input name="organizationId" type="hidden" value={organization.id} />
                        <input name="assign" type="hidden" value="true" />
                        <input name="userId" type="hidden" value={selected} />
                        <FieldGroup className="gap-4">
                            <Field>
                                <FieldLabel htmlFor={`${fieldId}-member`}>账号</FieldLabel>
                                <Select
                                    items={options.map((user) => ({
                                        value: user.userId,
                                        label: `${user.displayName}（${user.username} · ${roleLabel(user.role)}）`,
                                    }))}
                                    onValueChange={(value) => setSelected(typeof value === "string" ? value : "")}
                                    value={selected === "" ? null : selected}>
                                    <SelectTrigger className="min-h-11 w-full" id={`${fieldId}-member`}>
                                        <SelectValue placeholder="选择教师或学员" />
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
                                <Input
                                    className="min-h-11"
                                    id={`${fieldId}-reason`}
                                    maxLength={2000}
                                    name="reason"
                                    placeholder="用于审计记录"
                                    required
                                />
                            </Field>
                        </FieldGroup>
                        <StatusNotice status={state.status} />
                        <DialogFooter>
                            <DialogClose render={<Button type="button" variant="outline" />}>取消</DialogClose>
                            <Button disabled={pending || !selected} type="submit">
                                {pending ? (
                                    <Spinner aria-hidden="true" data-icon="inline-start" />
                                ) : (
                                    <Plus aria-hidden="true" data-icon="inline-start" />
                                )}
                                {pending ? "正在添加…" : "加入组织"}
                            </Button>
                        </DialogFooter>
                    </form>
                ) : (
                    <p className="text-sm text-muted-foreground">暂无可添加的账号。</p>
                )}
            </DialogContent>
        </Dialog>
    );
}

function RemoveOrganizationMemberDialog({ organizationId, member }: { organizationId: string; member: OrgMember }) {
    const fieldId = useId();
    const [open, setOpen] = useState(false);
    const [state, action, pending] = useActionState(setOrganizationMemberAction, {});

    useEffect(() => {
        if (state.status === "saved") setOpen(false);
    }, [state.status]);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button size="sm" variant="destructive" />}>
                <Trash2 aria-hidden="true" data-icon="inline-start" />
                删除
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>移除成员：{member.displayName}</DialogTitle>
                    <DialogDescription>移除后该账号将退出组织并释放席位。此操作需要填写审计原因。</DialogDescription>
                </DialogHeader>
                <form action={action} className="flex flex-col gap-4">
                    <input name="organizationId" type="hidden" value={organizationId} />
                    <input name="userId" type="hidden" value={member.userId} />
                    <input name="assign" type="hidden" value="false" />
                    <FieldGroup className="gap-4">
                        <Field>
                            <FieldLabel htmlFor={`${fieldId}-reason`}>操作原因</FieldLabel>
                            <Input
                                className="min-h-11"
                                id={`${fieldId}-reason`}
                                maxLength={2000}
                                name="reason"
                                placeholder={`说明将 ${member.displayName} 移出组织的原因`}
                                required
                            />
                        </Field>
                    </FieldGroup>
                    <StatusNotice status={state.status} />
                    <DialogFooter>
                        <DialogClose render={<Button type="button" variant="outline" />}>取消</DialogClose>
                        <Button disabled={pending} type="submit" variant="destructive">
                            {pending ? (
                                <Spinner aria-hidden="true" data-icon="inline-start" />
                            ) : (
                                <Trash2 aria-hidden="true" data-icon="inline-start" />
                            )}
                            {pending ? "正在移除…" : "确认移除"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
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

function OrganizationManagerDialog({ organizationId, member }: { organizationId: string; member: OrgMember }) {
    const fieldId = useId();
    const [open, setOpen] = useState(false);
    const [state, action, pending] = useActionState(setOrganizationManagerAction, {});
    const nextIsManager = !member.isManager;

    useEffect(() => {
        if (state.status === "saved") setOpen(false);
    }, [state.status]);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button size="sm" variant={nextIsManager ? "outline" : "destructive"} />}>
                {nextIsManager ? "设为管理员" : "取消管理员"}
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>
                        {nextIsManager ? "设为组织管理员" : "取消组织管理员"}：{member.displayName}
                    </DialogTitle>
                    <DialogDescription>
                        {nextIsManager
                            ? "设为组织管理员后，该账号可以进入组织工作台并提交席位/开票申请。"
                            : "取消组织管理员后，该账号将不能继续管理组织工作台。"}
                    </DialogDescription>
                </DialogHeader>
                <form action={action} className="flex flex-col gap-4">
                    <input name="organizationId" type="hidden" value={organizationId} />
                    <input name="userId" type="hidden" value={member.userId} />
                    <input name="isManager" type="hidden" value={nextIsManager ? "true" : "false"} />
                    <FieldGroup className="gap-4">
                        <Field>
                            <FieldLabel htmlFor={`${fieldId}-reason`}>操作原因</FieldLabel>
                            <Input
                                className="min-h-11"
                                id={`${fieldId}-reason`}
                                maxLength={2000}
                                name="reason"
                                placeholder="用于审计记录"
                                required
                            />
                        </Field>
                    </FieldGroup>
                    <StatusNotice status={state.status} />
                    <DialogFooter>
                        <DialogClose render={<Button type="button" variant="outline" />}>取消</DialogClose>
                        <Button disabled={pending} type="submit" variant={nextIsManager ? "default" : "destructive"}>
                            {pending ? <Spinner aria-hidden="true" data-icon="inline-start" /> : null}
                            {pending ? "正在保存…" : "确认设置"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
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
    const pendingRequests = data.requests.filter((request) => request.status === "pending").length;

    return (
        <div className="flex w-full flex-col gap-8 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <header className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex flex-col gap-2">
                    <p className="flex items-center gap-2 text-sm font-medium text-primary">
                        <Building2 aria-hidden="true" />
                        组织管理
                    </p>
                    <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">组织</h1>
                    <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                        为学校、机构维护组织席位与订阅。成员默认占用组织席位；组织订阅生效期间个人订阅暂停并在离组后恢复。
                    </p>
                </div>
                <ModeratorItemDialog
                    title="新建组织"
                    description="设置名称、席位上限与账单联系人；所有变更写入审计。"
                    trigger={
                        <>
                            <Plus aria-hidden="true" data-icon="inline-start" />
                            新建组织
                        </>
                    }
                    triggerVariant="button"
                    closeOnSave
                    className="min-h-11 border-transparent bg-primary px-4 text-primary-foreground hover:bg-primary/80">
                    <OrganizationForm />
                </ModeratorItemDialog>
            </header>

            <Tabs className="min-w-0 gap-6" defaultValue="manage">
                <TabsList aria-label="组织管理分区" className="min-h-11 w-full max-w-full flex-wrap" variant="line">
                    <TabsTrigger className="min-h-11 px-4" value="manage">
                        管理
                    </TabsTrigger>
                    <TabsTrigger className="min-h-11 px-4" value="requests">
                        申请{pendingRequests ? `（${pendingRequests} 待处理）` : ""}
                    </TabsTrigger>
                </TabsList>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="manage">
                    <div className="flex flex-col gap-3">
                        {organizations.length ? (
                            <div className="overflow-hidden rounded-xl border">
                                <Table className="min-w-[62rem]">
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="w-[24%]">组织</TableHead>
                                            <TableHead className="w-[14%]">成员 / 席位</TableHead>
                                            <TableHead className="w-[22%]">成员分布</TableHead>
                                            <TableHead className="w-[20%]">订阅</TableHead>
                                            <TableHead className="w-[14%]">创建时间</TableHead>
                                            <TableHead className="w-[6%] text-end">操作</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {organizations.map((org) => {
                                            const status = org.subscription
                                                ? (STATUS_LABELS[org.subscription.status] ?? {
                                                      label: org.subscription.status,
                                                      tone: "secondary" as const,
                                                  })
                                                : null;
                                            const counts = organizationMemberCounts(org);
                                            return (
                                                <TableRow key={org.id}>
                                                    <TableCell className="whitespace-normal">
                                                        <Link
                                                            className="font-medium underline-offset-4 hover:underline"
                                                            href={`/portal/organizations/${org.id}`}>
                                                            {org.name}
                                                        </Link>
                                                        <p className="mt-1 text-xs text-muted-foreground">
                                                            {org.billingContact || "未填写账单联系人"}
                                                        </p>
                                                    </TableCell>
                                                    <TableCell className="text-muted-foreground tabular-nums">
                                                        {org.members.length} 人
                                                        <span className="block text-xs">
                                                            {org.seatsUsed} / {org.seatLimit ?? "不限"} 席位
                                                        </span>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex flex-wrap gap-1.5">
                                                            <Badge variant="outline">学生 {counts.students}</Badge>
                                                            <Badge variant="outline">教师 {counts.teachers}</Badge>
                                                            <Badge variant="secondary">管理员 {counts.managers}</Badge>
                                                            {counts.others ? (
                                                                <Badge variant="outline">其他 {counts.others}</Badge>
                                                            ) : null}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="whitespace-normal">
                                                        {org.subscription ? (
                                                            <>
                                                                <Badge variant={status?.tone ?? "secondary"}>
                                                                    {status?.label}
                                                                </Badge>
                                                                <p className="mt-1 text-xs text-muted-foreground">
                                                                    {org.subscription.planName} ·{" "}
                                                                    {CYCLE_LABELS[org.subscription.billingCycle] ??
                                                                        org.subscription.billingCycle}
                                                                    {org.subscription.currentPeriodEnd
                                                                        ? ` · 到期 ${formatDateTime(org.subscription.currentPeriodEnd) ?? "—"}`
                                                                        : " · 不限期"}
                                                                </p>
                                                            </>
                                                        ) : (
                                                            <Badge variant="outline">未订阅</Badge>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="text-muted-foreground">
                                                        {formatDateTime(org.createdAt) ?? "—"}
                                                    </TableCell>
                                                    <TableCell className="text-end">
                                                        <Link
                                                            className={buttonVariants({ variant: "outline", size: "sm" })}
                                                            href={`/portal/organizations/${org.id}`}>
                                                            管理
                                                        </Link>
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
                                    <EmptyTitle>还没有组织</EmptyTitle>
                                    <EmptyDescription>使用右上角「新建组织」创建第一个组织。</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}
                    </div>
                </TabsContent>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="requests">
                    <section aria-labelledby="org-requests-title" className="min-w-0">
                        <div className="mb-4 flex flex-col gap-1">
                            <h2 className="text-lg font-semibold" id="org-requests-title">
                                席位与开票申请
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
                </TabsContent>
            </Tabs>
        </div>
    );
}

export function ModeratorOrganizationDetail({
    organization,
    users,
    plans,
}: {
    organization: Org;
    users: User[];
    plans: Plan[];
}) {
    const status = organization.subscription
        ? (STATUS_LABELS[organization.subscription.status] ?? {
              label: organization.subscription.status,
              tone: "secondary" as const,
          })
        : null;
    const counts = organizationMemberCounts(organization);

    return (
        <div className="flex w-full flex-col gap-8 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <Link
                className="flex w-fit items-center gap-1 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                href="/portal/organizations">
                <ArrowLeft aria-hidden="true" className="size-4" />
                返回组织列表
            </Link>

            <header className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex flex-col gap-2">
                    <p className="flex items-center gap-2 text-sm font-medium text-primary">
                        <Building2 aria-hidden="true" />
                        组织详情
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{organization.name}</h1>
                        {organization.subscription ? (
                            <Badge variant={status?.tone ?? "secondary"}>{status?.label}</Badge>
                        ) : (
                            <Badge variant="outline">未订阅</Badge>
                        )}
                        {organization.subscription?.readOnly ? <Badge variant="outline">只读</Badge> : null}
                    </div>
                    <p className="text-sm text-muted-foreground">
                        {organization.members.length} 名成员 · 学生 {counts.students} · 教师 {counts.teachers} · 管理员{" "}
                        {counts.managers} · 创建于 {formatDateTime(organization.createdAt) ?? "—"}
                    </p>
                </div>
            </header>

            <Tabs className="min-w-0 gap-6" defaultValue="overview">
                <TabsList aria-label="组织详情分区" className="min-h-11 w-full max-w-full flex-wrap" variant="line">
                    <TabsTrigger className="min-h-11 px-4" value="overview">
                        概况
                    </TabsTrigger>
                    <TabsTrigger className="min-h-11 px-4" value="members">
                        成员（{organization.members.length}）
                    </TabsTrigger>
                    <TabsTrigger className="min-h-11 px-4" value="subscription">
                        订阅
                    </TabsTrigger>
                </TabsList>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="overview">
                    <Card>
                        <CardHeader>
                            <CardTitle>基本信息</CardTitle>
                            <CardDescription>
                                修改组织名称、席位上限与账单联系人。当前席位 {organization.seatsUsed} /{" "}
                                {organization.seatLimit ?? "不限"}。
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <OrganizationForm organization={organization} />
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="members">
                    <div className="flex min-w-0 flex-col gap-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="flex flex-col gap-1">
                                <h2 className="text-lg font-semibold" id="organization-members-title">
                                    成员
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                    教师与学员都从平台账号中选择；组织管理员会占用一个席位，移除操作会写入审计记录。
                                </p>
                            </div>
                            <AddOrganizationMemberDialog organization={organization} users={users} />
                        </div>

                        {organization.members.length ? (
                            <div className="overflow-hidden rounded-xl border">
                                <Table className="min-w-[56rem]">
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="w-[20%]">姓名</TableHead>
                                            <TableHead className="w-[20%]">用户名</TableHead>
                                            <TableHead className="w-[12%]">角色</TableHead>
                                            <TableHead className="w-[12%]">状态</TableHead>
                                            <TableHead className="w-[16%]">组织管理员</TableHead>
                                            <TableHead className="w-[20%] text-end">操作</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {organization.members.map((member) => {
                                            const status = accountStatusLabel(member.status);
                                            return (
                                                <TableRow key={member.userId}>
                                                    <TableCell className="font-medium whitespace-normal">
                                                        {member.displayName}
                                                    </TableCell>
                                                    <TableCell className="font-mono text-xs text-muted-foreground">
                                                        {member.username}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant={member.role === "teacher" ? "secondary" : "outline"}>
                                                            {roleLabel(member.role)}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant={status.tone}>{status.label}</Badge>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant={member.isManager ? "default" : "secondary"}>
                                                            {member.isManager ? "组织管理员" : "普通成员"}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-end">
                                                        <div className="flex items-center justify-end gap-2">
                                                            <OrganizationManagerDialog
                                                                organizationId={organization.id}
                                                                member={member}
                                                            />
                                                            <RemoveOrganizationMemberDialog
                                                                organizationId={organization.id}
                                                                member={member}
                                                            />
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
                                    <EmptyTitle>还没有成员</EmptyTitle>
                                    <EmptyDescription>使用右上角「添加成员」加入第一位教师或学员。</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}
                    </div>
                </TabsContent>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="subscription">
                    <Card>
                        <CardHeader>
                            <CardTitle>组织订阅</CardTitle>
                            <CardDescription>
                                {organization.subscription
                                    ? `${organization.subscription.planName} · ${
                                          CYCLE_LABELS[organization.subscription.billingCycle] ??
                                          organization.subscription.billingCycle
                                      } · 到期 ${
                                          organization.subscription.currentPeriodEnd
                                              ? (formatDateTime(organization.subscription.currentPeriodEnd) ?? "—")
                                              : "不限期"
                                      }`
                                    : "当前未订阅组织套餐。"}
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <GrantOrgSubscriptionForm orgId={organization.id} plans={plans} />
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}
