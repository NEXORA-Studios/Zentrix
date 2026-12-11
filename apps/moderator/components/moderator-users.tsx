import Link from "next/link";
import { ChevronDown, Search, UsersRound } from "lucide-react";

import type { AdminClassList, AdminUserList } from "@zentrix/api-client/types";
import { Badge } from "@zentrix/ui/components/badge";
import { Button } from "@zentrix/ui/components/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@zentrix/ui/components/collapsible";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/ui/components/empty";
import { Input } from "@zentrix/ui/components/input";
import { AccountStatusForm, CreateClassForm, CsvImportForm, MembershipForm, ResetPasswordForm } from "@/components/admin-forms";
import { accountStatusLabel, classStatusLabel, formatDate, roleLabel } from "@/lib/format";

function roleTone(role: string) {
    if (role === "admin") return "default" as const;
    if (role === "teacher") return "secondary" as const;
    return "outline" as const;
}

export function ModeratorUsers({
    users,
    classes,
    query,
}: {
    users: AdminUserList;
    classes: AdminClassList["classes"];
    query?: string;
}) {
    const counts = {
        student: users.users.filter((user) => user.role === "student").length,
        teacher: users.users.filter((user) => user.role === "teacher").length,
        admin: users.users.filter((user) => user.role === "admin").length,
    };

    return (
        <div className="flex w-full flex-col gap-10 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <header className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                    <p className="flex items-center gap-2 text-sm font-medium text-primary">
                        <UsersRound aria-hidden="true" />
                        账号管理
                    </p>
                    <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">用户与班级</h1>
                    <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                        创建与停用账号，统一维护班级成员与授课教师。
                    </p>
                </div>
                <form action="/portal/users" className="flex w-full max-w-xl flex-wrap items-end gap-2" method="get">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                        <Input
                            aria-label="按用户名或姓名搜索账号"
                            className="min-h-11"
                            defaultValue={query ?? ""}
                            maxLength={80}
                            name="q"
                            placeholder="搜索用户名或姓名"
                            type="search"
                        />
                    </div>
                    <Button className="min-h-11" type="submit" variant="outline">
                        <Search aria-hidden="true" data-icon="inline-start" />
                        搜索
                    </Button>
                    {query ? (
                        <Link
                            className="inline-flex min-h-11 items-center px-2 text-sm text-muted-foreground underline underline-offset-4"
                            href="/portal/users">
                            清除
                        </Link>
                    ) : null}
                </form>
            </header>

            <section aria-labelledby="accounts-title" className="min-w-0">
                <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                    <div className="flex flex-col gap-1">
                        <h2 className="text-lg font-semibold" id="accounts-title">
                            账号
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            {query ? `匹配「${query}」的账号` : "最近创建的 250 个账号"}（管理员账号只能在部署时创建）。
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">学员 {counts.student}</Badge>
                        <Badge variant="secondary">教师 {counts.teacher}</Badge>
                        <Badge>管理员 {counts.admin}</Badge>
                    </div>
                </div>

                {users.users.length ? (
                    <ul className="flex flex-col">
                        {users.users.map((user) => {
                            const status = accountStatusLabel(user.status);
                            const manageable = user.role !== "admin";
                            return (
                                <li key={user.userId}>
                                    <Collapsible>
                                        <div className="flex flex-col gap-3 border-t py-4 sm:flex-row sm:items-center sm:justify-between">
                                            <div className="flex min-w-0 flex-col gap-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="font-mono text-sm font-medium">{user.username}</span>
                                                    <Badge variant={roleTone(user.role)}>{roleLabel(user.role)}</Badge>
                                                    <Badge variant={status.tone}>{status.label}</Badge>
                                                </div>
                                                <p className="truncate text-sm">{user.displayName}</p>
                                                <p className="text-xs text-muted-foreground">
                                                    创建于 {formatDate(user.createdAt) ?? "—"}
                                                </p>
                                            </div>
                                            {manageable ? (
                                                <CollapsibleTrigger className="flex min-h-11 w-fit items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium transition-colors hover:bg-muted [&[data-panel-open]>svg]:rotate-180">
                                                    管理
                                                    <ChevronDown aria-hidden="true" className="size-4 transition-transform" />
                                                </CollapsibleTrigger>
                                            ) : (
                                                <span className="text-xs text-muted-foreground">管理员账号不可在此修改</span>
                                            )}
                                        </div>
                                        {manageable ? (
                                            <CollapsibleContent keepMounted>
                                                <div className="grid gap-6 border-t bg-muted/30 p-4 lg:grid-cols-2">
                                                    <ResetPasswordForm
                                                        displayName={user.displayName || user.username}
                                                        userId={user.userId}
                                                    />
                                                    <AccountStatusForm
                                                        displayName={user.displayName || user.username}
                                                        status={user.status}
                                                        userId={user.userId}
                                                    />
                                                </div>
                                            </CollapsibleContent>
                                        ) : null}
                                    </Collapsible>
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <Empty className="min-h-40 rounded-xl border border-dashed">
                        <EmptyHeader>
                            <EmptyTitle>没有匹配的账号</EmptyTitle>
                            <EmptyDescription>调整搜索关键词，或使用下方 CSV 批量创建账号。</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                )}
            </section>

            <section aria-labelledby="csv-title" className="flex flex-col gap-5 border-t pt-8">
                <div className="flex flex-col gap-1">
                    <h2 className="text-lg font-semibold" id="csv-title">
                        批量导入账号
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        上传 CSV 后先预览校验结果，确认无误再创建账号，并立即保存生成的一次性密码。
                    </p>
                </div>
                <CsvImportForm />
            </section>

            <section aria-labelledby="classes-title" className="flex flex-col gap-5 border-t pt-8">
                <div className="flex flex-col gap-1">
                    <h2 className="text-lg font-semibold" id="classes-title">
                        班级
                    </h2>
                    <p className="text-sm text-muted-foreground">展开班级可分配教师与学员，所有成员变更都会记录审计原因。</p>
                </div>

                <div className="max-w-3xl rounded-xl border p-4">
                    <p className="mb-4 text-sm font-medium">新建班级</p>
                    <CreateClassForm />
                </div>

                {classes.length ? (
                    <ul className="flex flex-col gap-3">
                        {classes.map((classItem) => {
                            const status = classStatusLabel(classItem.status);
                            return (
                                <li key={classItem.id}>
                                    <Collapsible className="rounded-xl border">
                                        <CollapsibleTrigger className="flex min-h-14 w-full items-center justify-between gap-3 px-4 text-start [&[data-panel-open]>svg]:rotate-180">
                                            <span className="flex min-w-0 flex-col gap-1">
                                                <span className="flex flex-wrap items-center gap-2">
                                                    <span className="font-medium">{classItem.name}</span>
                                                    <Badge variant={status.tone}>{status.label}</Badge>
                                                </span>
                                                <span className="text-xs text-muted-foreground">
                                                    时区 {classItem.timezone} · {classItem.studentIds.length} 名学员 ·{" "}
                                                    {classItem.teacherIds.length} 名教师 · 创建于{" "}
                                                    {formatDate(classItem.createdAt) ?? "—"}
                                                </span>
                                            </span>
                                            <ChevronDown
                                                aria-hidden="true"
                                                className="shrink-0 text-muted-foreground transition-transform"
                                            />
                                        </CollapsibleTrigger>
                                        <CollapsibleContent keepMounted>
                                            <div className="border-t p-4">
                                                <MembershipForm classId={classItem.id} classes={classItem} users={users} />
                                            </div>
                                        </CollapsibleContent>
                                    </Collapsible>
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <Empty className="min-h-40 rounded-xl border border-dashed">
                        <EmptyHeader>
                            <EmptyTitle>还没有班级</EmptyTitle>
                            <EmptyDescription>使用上方表单创建第一个班级。</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                )}
            </section>
        </div>
    );
}
