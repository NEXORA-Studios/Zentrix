import { UsersRound } from "lucide-react";

import type { AdminClassList, AdminUserList } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-ui/components/badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-ui/components/empty";
import { CreateClassForm, CsvImportForm, MembershipForm } from "@/components/admin-forms";
import { classStatusLabel, formatDate } from "@/lib/format";
import { ModeratorAccounts } from "@/components/moderator-accounts";
import { ModeratorItemDialog } from "@/components/moderator-item-dialog";

export function ModeratorUsers({
    users,
    classes,
    currentUserId,
    query,
}: {
    users: AdminUserList;
    classes: AdminClassList["classes"];
    currentUserId: string;
    query?: string;
}) {
    return (
        <div className="flex w-full flex-col gap-10 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <header className="flex flex-col gap-2">
                <p className="flex items-center gap-2 text-sm font-medium text-primary">
                    <UsersRound aria-hidden="true" />
                    账号管理
                </p>
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">用户与班级</h1>
                <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                    创建与停用账号，统一维护班级成员与授课教师。
                </p>
            </header>

            <section aria-labelledby="accounts-title" className="min-w-0">
                <div className="mb-4 flex flex-col gap-1">
                    <h2 className="text-lg font-semibold" id="accounts-title">
                        账号
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        {query ? `匹配「${query}」的账号` : "最近创建的 250 个账号"}
                        （管理员账号只能在部署时创建，账号之间只能互相重置密码）。
                    </p>
                </div>
                <ModeratorAccounts accounts={users.users} currentUserId={currentUserId} query={query} />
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
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                        <h2 className="text-lg font-semibold" id="classes-title">
                            班级
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            点击班级，在弹窗中分配或移除教师与学员；变更需要填写审计原因。
                        </p>
                    </div>
                    <ModeratorItemDialog
                        title="新建班级"
                        description="设置班级名称和时区。"
                        trigger="新建班级"
                        className="min-h-10 w-fit justify-center rounded-lg border px-4 font-medium">
                        <CreateClassForm />
                    </ModeratorItemDialog>
                </div>

                {classes.length ? (
                    <ul className="flex flex-col gap-3">
                        {classes.map((classItem) => {
                            const status = classStatusLabel(classItem.status);
                            return (
                                <li key={classItem.id}>
                                    <ModeratorItemDialog
                                        title={`管理班级：${classItem.name}`}
                                        description="分配或移除教师与学员，变更会记录操作原因。"
                                        className="rounded-xl border"
                                        trigger={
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
                                        }>
                                        <MembershipForm classId={classItem.id} classes={classItem} users={users} />
                                    </ModeratorItemDialog>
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
