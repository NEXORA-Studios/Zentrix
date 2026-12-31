"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

import type { AdminUserList, Pagination } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";
import { Input } from "@zentrix/package-shadcn_ui/components/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@zentrix/package-shadcn_ui/components/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@zentrix/package-shadcn_ui/components/tabs";
import { AccountStatusForm, ResetPasswordForm, UserRolesForm } from "@/components/admin-forms";
import { ConsolePagination } from "@/components/console-pagination";
import { ModeratorItemDialog } from "@/components/moderator-item-dialog";
import { accountStatusLabel, formatDate, roleLabel } from "@/lib/format";

type Account = AdminUserList["users"][number];
type Role = Account["role"];

const ROLE_TABS: { value: Role; label: string }[] = [
    { value: "student", label: "学员" },
    { value: "teacher", label: "教师" },
    { value: "admin", label: "组织管理员" },
    { value: "console", label: "平台运维" },
];

function roleTone(role: Role) {
    if (role === "console") return "default" as const;
    if (role === "admin" || role === "teacher") return "secondary" as const;
    return "outline" as const;
}

function AccountAction({ account, currentUserId }: { account: Account; currentUserId: string }) {
    const name = account.displayName || account.username;
    if (account.userId === currentUserId) {
        return (
            <Button aria-label="当前登录账号，不能在此修改" size="lg" disabled variant="outline">
                当前账号
            </Button>
        );
    }
    if (account.role === "console") {
        return (
            <ModeratorItemDialog
                title={`重置密码：${name}`}
                description="为其他平台运维账号生成临时密码，操作需要填写审计原因；账号状态只能由本人处理。"
                trigger="重置密码"
                triggerVariant="button">
                <ResetPasswordForm displayName={name} userId={account.userId} />
            </ModeratorItemDialog>
        );
    }
    return (
        <ModeratorItemDialog
            title={`管理账号：${name}`}
            description="重置临时密码或更改账号状态，操作需要填写审计原因。"
            trigger="管理账号"
            triggerVariant="button">
            <div className="grid gap-6 lg:grid-cols-2">
                <ResetPasswordForm displayName={name} userId={account.userId} />
                <AccountStatusForm displayName={name} status={account.status} userId={account.userId} />
                <div className="border-t pt-4 lg:col-span-2">
                    <UserRolesForm displayName={name} roles={account.roles ?? [account.role]} userId={account.userId} />
                </div>
            </div>
        </ModeratorItemDialog>
    );
}

function AccountCards({ accounts, currentUserId }: { accounts: Account[]; currentUserId: string }) {
    return (
        <ul aria-label="账号列表" className="flex flex-col gap-3 xl:hidden">
            {accounts.map((account) => {
                const status = accountStatusLabel(account.status);
                const name = account.displayName || account.username;
                const summary = (
                    <>
                        <span className="flex min-w-0 flex-1 flex-col gap-1 text-start">
                            <span className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-sm font-medium">{account.username}</span>
                                <Badge variant={roleTone(account.role)}>{roleLabel(account.role)}</Badge>
                                <Badge variant={status.tone}>{status.label}</Badge>
                            </span>
                            <span className="text-sm">{account.displayName || "—"}</span>
                            <span className="text-xs text-muted-foreground">创建于 {formatDate(account.createdAt) ?? "—"}</span>
                        </span>
                    </>
                );
                return (
                    <li className="min-w-0" key={account.userId}>
                        {account.userId === currentUserId ? (
                            <div className="flex min-h-20 min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
                                {summary}
                                <AccountAction account={account} currentUserId={currentUserId} />
                            </div>
                        ) : (
                            <ModeratorItemDialog
                                title={account.role === "console" ? `重置密码：${name}` : `管理账号：${name}`}
                                description={
                                    account.role === "console"
                                        ? "为其他平台运维账号生成临时密码，操作需要填写审计原因；账号状态只能由本人处理。"
                                        : "重置临时密码或更改账号状态，操作需要填写审计原因。"
                                }
                                className="min-h-20 rounded-xl border p-4"
                                trigger={summary}>
                                {account.role === "console" ? (
                                    <ResetPasswordForm displayName={name} userId={account.userId} />
                                ) : (
                                    <div className="grid gap-6 lg:grid-cols-2">
                                        <ResetPasswordForm displayName={name} userId={account.userId} />
                                        <AccountStatusForm displayName={name} status={account.status} userId={account.userId} />
                                        <div className="border-t pt-4 lg:col-span-2">
                                            <UserRolesForm
                                                displayName={name}
                                                roles={account.roles ?? [account.role]}
                                                userId={account.userId}
                                            />
                                        </div>
                                    </div>
                                )}
                            </ModeratorItemDialog>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}

function AccountTable({ accounts, currentUserId }: { accounts: Account[]; currentUserId: string }) {
    return (
        <div className="hidden min-w-0 overflow-hidden rounded-xl border xl:block">
            <Table className="table-fixed">
                <TableHeader>
                    <TableRow>
                        <TableHead className="w-[18%]">用户名</TableHead>
                        <TableHead className="w-[20%]">姓名</TableHead>
                        <TableHead className="w-[12%]">角色</TableHead>
                        <TableHead className="w-[12%]">状态</TableHead>
                        <TableHead className="w-[20%] whitespace-normal">创建时间</TableHead>
                        <TableHead className="w-[18%] text-end">操作</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {accounts.map((account) => {
                        const status = accountStatusLabel(account.status);
                        return (
                            <TableRow key={account.userId}>
                                <TableCell className="font-mono break-words whitespace-normal">{account.username}</TableCell>
                                <TableCell className="break-words whitespace-normal">{account.displayName || "—"}</TableCell>
                                <TableCell>
                                    <Badge variant={roleTone(account.role)}>{roleLabel(account.role)}</Badge>
                                </TableCell>
                                <TableCell>
                                    <Badge variant={status.tone}>{status.label}</Badge>
                                </TableCell>
                                <TableCell className="whitespace-normal text-muted-foreground">
                                    {formatDate(account.createdAt) ?? "—"}
                                </TableCell>
                                <TableCell className="text-end">
                                    <div className="flex justify-end">
                                        <AccountAction account={account} currentUserId={currentUserId} />
                                    </div>
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </div>
    );
}

export function ModeratorAccounts({
    accounts,
    currentUserId,
    query,
    role,
    roleCounts,
    pagination,
}: {
    accounts: Account[];
    currentUserId: string;
    query?: string;
    role: Role;
    roleCounts?: Record<Role, number>;
    pagination?: Pagination;
}) {
    const router = useRouter();
    const counts = roleCounts ?? ROLE_TABS.reduce<Record<Role, number>>(
        (totals, tab) => ({ ...totals, [tab.value]: accounts.filter((account) => account.role === tab.value).length }),
        { student: 0, teacher: 0, admin: 0, console: 0 }
    );
    const changeRole = (nextRole: string) => {
        const params = new URLSearchParams();
        if (query) params.set("q", query);
        params.set("role", nextRole);
        router.push(`/workspace/console/users?${params.toString()}`);
    };

    return (
        <>
            <Tabs className="gap-4" onValueChange={changeRole} value={role}>
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                    <TabsList aria-label="按角色切换账号列表" className="min-h-9 shrink-0">
                        {ROLE_TABS.map((tab) => (
                            <TabsTrigger key={tab.value} value={tab.value}>
                                {tab.label}
                                <span className="text-xs text-muted-foreground tabular-nums">{counts[tab.value]}</span>
                            </TabsTrigger>
                        ))}
                    </TabsList>
                    <form
                        action="/workspace/console/users"
                        aria-label="搜索账号"
                        className="flex min-w-0 grow basis-full items-center justify-end gap-2 md:basis-96"
                        method="get"
                        role="search">
                        <input name="role" type="hidden" value={role} />
                        <Input
                            aria-label="按用户名或姓名搜索账号"
                            className="h-9 w-auto min-w-0 flex-1 md:max-w-64"
                            defaultValue={query ?? ""}
                            maxLength={80}
                            name="q"
                            placeholder="搜索账号"
                            type="search"
                        />
                        <Button
                            aria-label="搜索"
                            className="w-9 px-0 sm:w-auto sm:px-2.5"
                            size="lg"
                            type="submit"
                            variant="outline">
                            <Search aria-hidden="true" />
                            <span className="hidden sm:inline">搜索</span>
                        </Button>
                        {query ? (
                            <Link
                                aria-label="清除搜索"
                                className="inline-flex size-9 shrink-0 items-center justify-center text-sm text-muted-foreground underline underline-offset-4 sm:w-auto sm:px-2"
                                href={`/workspace/console/users?role=${role}`}>
                                <span className="sm:hidden">×</span>
                                <span className="hidden sm:inline">清除</span>
                            </Link>
                        ) : null}
                    </form>
                </div>
                {ROLE_TABS.map((tab) => {
                    const visible = accounts.filter((account) => account.role === tab.value);
                    return (
                        <TabsContent className="flex flex-col gap-3" key={tab.value} value={tab.value}>
                            {visible.length ? (
                                <>
                                    <AccountCards accounts={visible} currentUserId={currentUserId} />
                                    <AccountTable accounts={visible} currentUserId={currentUserId} />
                                </>
                            ) : (
                                <Empty className="min-h-40 rounded-xl border border-dashed">
                                    <EmptyHeader>
                                        <EmptyTitle>没有{tab.label}账号</EmptyTitle>
                                        <EmptyDescription>调整搜索关键词，或切换到「添加新用户」创建账号。</EmptyDescription>
                                    </EmptyHeader>
                                </Empty>
                            )}
                        </TabsContent>
                    );
                })}
            </Tabs>
            <ConsolePagination
                label="账号分页"
                page={pagination?.page ?? 1}
                pageSize={pagination?.pageSize ?? 25}
                params={{ q: query, role }}
                path="/workspace/console/users"
                total={pagination?.total ?? accounts.length}
            />
        </>
    );
}
