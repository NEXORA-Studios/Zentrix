"use client";

import { useActionState, useEffect, useId, useState } from "react";
import Link from "next/link";
import { ArrowLeft, GraduationCap, Plus, Trash2 } from "lucide-react";

import type { AdminClassList, AdminUserList } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { Button } from "@zentrix/package-shadcn_ui/components/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@zentrix/package-shadcn_ui/components/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";
import { Field, FieldGroup, FieldLabel } from "@zentrix/package-shadcn_ui/components/field";
import { Input } from "@zentrix/package-shadcn_ui/components/input";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@zentrix/package-shadcn_ui/components/select";
import { Spinner } from "@zentrix/package-shadcn_ui/components/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@zentrix/package-shadcn_ui/components/table";
import type { MutationState } from "@/app/actions/types";
import { setMembershipAction } from "@/app/actions/administration";
import { StatusNotice } from "@/components/form-status";
import { classStatusLabel, formatDate, roleLabel } from "@/lib/format";

type ClassItem = AdminClassList["classes"][number];
type Member = ClassItem["members"][number];

function AddMemberDialog({ classItem, users }: { classItem: ClassItem; users: AdminUserList }) {
    const fieldId = useId();
    const [open, setOpen] = useState(false);
    const [selected, setSelected] = useState("");
    const [state, action, pending] = useActionState(setMembershipAction, {} as MutationState);

    const options = [
        ...users.teachers
            .filter((teacher) => !classItem.teacherIds.includes(teacher.userId))
            .map((teacher) => ({ value: `teacher:${teacher.userId}`, label: `${teacher.name}（教师）` })),
        ...users.students
            .filter((student) => !classItem.studentIds.includes(student.userId))
            .map((student) => ({ value: `student:${student.userId}`, label: `${student.name}（学员）` })),
    ];
    const [role, userId] = selected.split(":");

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
            <DialogTrigger render={<Button size="lg" />}>
                <Plus aria-hidden="true" data-icon="inline-start" />
                添加成员
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>添加成员</DialogTitle>
                    <DialogDescription>选择教师或学员加入「{classItem.name}」；操作会记录审计原因。</DialogDescription>
                </DialogHeader>
                {options.length ? (
                    <form action={action} className="flex flex-col gap-4">
                        <input name="classId" type="hidden" value={classItem.id} />
                        <input name="assign" type="hidden" value="true" />
                        <input name="role" type="hidden" value={role ?? ""} />
                        <input name="userId" type="hidden" value={userId ?? ""} />
                        <FieldGroup className="gap-4">
                            <Field>
                                <FieldLabel htmlFor={`${fieldId}-member`}>成员</FieldLabel>
                                <Select
                                    items={options}
                                    onValueChange={(value) => setSelected(typeof value === "string" ? value : "")}
                                    value={selected === "" ? null : selected}>
                                    <SelectTrigger className="min-h-11 w-full" id={`${fieldId}-member`}>
                                        <SelectValue placeholder="选择要加入的教师或学员" />
                                    </SelectTrigger>
                                    <SelectContent align="start" alignItemWithTrigger={false}>
                                        <SelectGroup>
                                            {options.map((option) => (
                                                <SelectItem key={option.value} value={option.value}>
                                                    {option.label}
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
                                {pending ? "正在添加…" : "加入班级"}
                            </Button>
                        </DialogFooter>
                    </form>
                ) : (
                    <p className="text-sm text-muted-foreground">暂无可添加的教师或学员。</p>
                )}
            </DialogContent>
        </Dialog>
    );
}

function RemoveMemberDialog({ classId, member }: { classId: string; member: Member }) {
    const fieldId = useId();
    const [open, setOpen] = useState(false);
    const [state, action, pending] = useActionState(setMembershipAction, {} as MutationState);

    useEffect(() => {
        if (state.status === "saved") setOpen(false);
    }, [state.status]);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button size="lg" variant="destructive" />}>
                <Trash2 aria-hidden="true" data-icon="inline-start" />
                删除
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>移除成员：{member.displayName}</DialogTitle>
                    <DialogDescription>移除后该成员将失去本班级访问权限。此操作需要填写审计原因。</DialogDescription>
                </DialogHeader>
                <form action={action} className="flex flex-col gap-4">
                    <input name="classId" type="hidden" value={classId} />
                    <input name="assign" type="hidden" value="false" />
                    <input name="role" type="hidden" value={member.role} />
                    <input name="userId" type="hidden" value={member.userId} />
                    <FieldGroup className="gap-4">
                        <Field>
                            <FieldLabel htmlFor={`${fieldId}-reason`}>操作原因</FieldLabel>
                            <Input
                                className="min-h-11"
                                id={`${fieldId}-reason`}
                                maxLength={2000}
                                name="reason"
                                placeholder={`说明将 ${member.displayName} 移出班级的原因`}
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

export function ModeratorClassDetail({ classItem, users }: { classItem: ClassItem; users: AdminUserList }) {
    const status = classStatusLabel(classItem.status);
    return (
        <div className="flex w-full flex-col gap-8 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <Link
                className="flex w-fit items-center gap-1 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                href="/portal/classes">
                <ArrowLeft aria-hidden="true" className="size-4" />
                返回班级列表
            </Link>

            <header className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex flex-col gap-2">
                    <p className="flex items-center gap-2 text-sm font-medium text-primary">
                        <GraduationCap aria-hidden="true" />
                        班级详情
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{classItem.name}</h1>
                        <Badge variant={status.tone}>{status.label}</Badge>
                    </div>
                    <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                        时区 {classItem.timezone} · 创建于 {formatDate(classItem.createdAt) ?? "—"} · {classItem.members.length}{" "}
                        名成员
                    </p>
                </div>
                <AddMemberDialog classItem={classItem} users={users} />
            </header>

            <section aria-labelledby="class-members-title" className="flex min-w-0 flex-col gap-4">
                <div className="flex flex-wrap items-end justify-between gap-2">
                    <div className="flex flex-col gap-1">
                        <h2 className="text-lg font-semibold" id="class-members-title">
                            成员
                        </h2>
                        <p className="text-sm text-muted-foreground">教师与学员都从平台账号中选择；移除操作会写入审计记录。</p>
                    </div>
                    <Badge variant="secondary">
                        {classItem.studentIds.length} 名学员 · {classItem.teacherIds.length} 名教师
                    </Badge>
                </div>

                {classItem.members.length ? (
                    <div className="overflow-hidden rounded-xl border">
                        <Table className="min-w-[48rem]">
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-[26%]">姓名</TableHead>
                                    <TableHead className="w-[24%]">用户名</TableHead>
                                    <TableHead className="w-[14%]">角色</TableHead>
                                    <TableHead className="w-[24%]">加入时间</TableHead>
                                    <TableHead className="w-[12%] text-end">操作</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {classItem.members.map((member) => (
                                    <TableRow key={`${member.role}:${member.userId}`}>
                                        <TableCell className="font-medium">{member.displayName}</TableCell>
                                        <TableCell className="font-mono text-xs text-muted-foreground">
                                            {member.username}
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant={member.role === "teacher" ? "secondary" : "outline"}>
                                                {roleLabel(member.role)}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-muted-foreground">
                                            {formatDate(member.assignedAt) ?? "—"}
                                        </TableCell>
                                        <TableCell className="text-end">
                                            <RemoveMemberDialog classId={classItem.id} member={member} />
                                        </TableCell>
                                    </TableRow>
                                ))}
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
            </section>
        </div>
    );
}
