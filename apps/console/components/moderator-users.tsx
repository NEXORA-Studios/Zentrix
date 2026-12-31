"use client";

import { UsersRound } from "lucide-react";

import type { AdminUserList, Role } from "@zentrix/package-api_client/types";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@zentrix/package-shadcn_ui/components/tabs";
import { NewUsersTable } from "@/components/admin-forms";
import { ModeratorAccounts } from "@/components/moderator-accounts";

export function ModeratorUsers({
    users,
    organizations,
    currentUserId,
    query,
    role,
}: {
    users: AdminUserList;
    organizations: { id: string; name: string }[];
    currentUserId: string;
    query?: string;
    role: Role;
}) {
    return (
        <div className="flex w-full flex-col gap-8 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <header className="flex flex-col gap-2">
                <p className="flex items-center gap-2 text-sm font-medium text-primary">
                    <UsersRound aria-hidden="true" />
                    账号管理
                </p>
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">账号</h1>
                <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                    管理平台账号状态、角色与临时密码，或创建新的学员与教师账号。
                </p>
            </header>

            <Tabs className="min-w-0 gap-6" defaultValue="manage">
                <TabsList aria-label="账号页面分区" className="min-h-11 w-full max-w-full flex-wrap" variant="line">
                    <TabsTrigger className="min-h-11 px-4" value="manage">
                        管理账号
                    </TabsTrigger>
                    <TabsTrigger className="min-h-11 px-4" value="add">
                        添加新用户
                    </TabsTrigger>
                </TabsList>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="manage">
                    <ModeratorAccounts
                        accounts={users.users}
                        currentUserId={currentUserId}
                        pagination={users.pagination}
                        query={query}
                        role={role}
                        roleCounts={users.roleCounts}
                    />
                </TabsContent>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="add">
                    <NewUsersTable organizations={organizations} />
                </TabsContent>
            </Tabs>
        </div>
    );
}
