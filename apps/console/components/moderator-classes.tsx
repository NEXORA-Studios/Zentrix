"use client";

import Link from "next/link";
import { GraduationCap, Plus } from "lucide-react";

import type { AdminClassList } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { buttonVariants } from "@zentrix/package-shadcn_ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@zentrix/package-shadcn_ui/components/table";
import { CreateClassForm } from "@/components/admin-forms";
import { ConsolePagination } from "@/components/console-pagination";
import { ModeratorItemDialog } from "@/components/moderator-item-dialog";
import { classStatusLabel, formatDate } from "@/lib/format";

export function ModeratorClasses({ classes, creationTeachers, pagination }: AdminClassList) {
    return (
        <div className="flex w-full flex-col gap-8 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <header className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex flex-col gap-2">
                    <p className="flex items-center gap-2 text-sm font-medium text-primary">
                        <GraduationCap aria-hidden="true" />
                        班级管理
                    </p>
                    <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">班级</h1>
                    <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                        创建班级并维护授课教师与学员名单；成员变更会记录审计原因。
                    </p>
                </div>
                <ModeratorItemDialog
                    title="新建班级"
                    description="所选教师将自动任教。班级归属创建后不可更改。"
                    trigger={
                        <>
                            <Plus aria-hidden="true" data-icon="inline-start" />
                            新建班级
                        </>
                    }
                    triggerVariant="primary">
                    <CreateClassForm teachers={creationTeachers} />
                </ModeratorItemDialog>
            </header>

            <section aria-labelledby="classes-title" className="flex min-w-0 flex-col gap-4">
                <div className="flex flex-col gap-1">
                    <h2 className="text-lg font-semibold" id="classes-title">
                        全部班级
                    </h2>
                    <p className="text-sm text-muted-foreground">打开班级查看成员，并添加或移除教师与学员。</p>
                </div>

                {classes.length ? (
                    <div className="overflow-hidden rounded-xl border">
                        <Table className="min-w-[52rem]">
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-[28%]">班级</TableHead>
                                    <TableHead className="w-[16%]">时区</TableHead>
                                    <TableHead className="w-[12%]">状态</TableHead>
                                    <TableHead className="w-[18%]">成员</TableHead>
                                    <TableHead className="w-[16%]">创建时间</TableHead>
                                    <TableHead className="w-[10%] text-end">操作</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {classes.map((classItem) => {
                                    const status = classStatusLabel(classItem.status);
                                    return (
                                        <TableRow key={classItem.id}>
                                            <TableCell className="whitespace-normal">
                                                <Link
                                                    className="font-medium underline-offset-4 hover:underline"
                                                    href={`/workspace/console/classes/${classItem.id}`}>
                                                    {classItem.name}
                                                </Link>
                                                <p className="mt-1 text-sm break-all text-muted-foreground">
                                                    {classItem.workspaceType === "organization"
                                                        ? `组织 · ${classItem.workspaceName}`
                                                        : classItem.workspaceType === "personal"
                                                          ? `个人 · ${classItem.workspaceName}`
                                                          : classItem.workspaceType === "legacy"
                                                            ? "历史班级 · 未绑定"
                                                            : "归属暂不可用"}
                                                </p>
                                            </TableCell>
                                            <TableCell className="text-muted-foreground">{classItem.timezone}</TableCell>
                                            <TableCell>
                                                <Badge variant={status.tone}>{status.label}</Badge>
                                            </TableCell>
                                            <TableCell className="text-muted-foreground tabular-nums">
                                                {classItem.studentIds.length} 名学员 · {classItem.teacherIds.length} 名教师
                                            </TableCell>
                                            <TableCell className="text-muted-foreground">
                                                {formatDate(classItem.createdAt) ?? "—"}
                                            </TableCell>
                                            <TableCell className="text-end">
                                                <Link
                                                    className={buttonVariants({ variant: "outline", size: "lg" })}
                                                    href={`/workspace/console/classes/${classItem.id}`}>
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
                            <EmptyTitle>还没有班级</EmptyTitle>
                            <EmptyDescription>使用右上角「新建班级」创建第一个班级。</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                )}
            </section>
            <ConsolePagination
                label="班级分页"
                page={pagination?.page ?? 1}
                pageSize={pagination?.pageSize ?? 25}
                path="/workspace/console/classes"
                total={pagination?.total ?? classes.length}
            />
        </div>
    );
}
