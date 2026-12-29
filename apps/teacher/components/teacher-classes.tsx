"use client";

import type { ReactNode } from "react";
import { ChevronDown, FilePlus2, GraduationCap, UsersRound } from "lucide-react";

import type { TeacherClassList, TeacherRegistrationKey, TeacherWorkspace } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@zentrix/package-shadcn_ui/components/collapsible";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";
import { Progress } from "@zentrix/package-shadcn_ui/components/progress";
import { CreateOfferingForm, OfferingRulesForm } from "@/components/class-forms";
import { ClassWorkspace } from "@/components/class-workspace";
import { RegistrationKeys } from "@/components/registration-keys";
import { TeacherQueryError } from "@/components/teacher-query-error";
import { classWorkspaceId, teacherClassWorkspaceId } from "@/lib/workspace";
import { classStatusLabel } from "@/lib/format";

export function TeacherClasses({
    data,
    error,
    registrationKeys = [],
    keyStatus,
    keyNotice,
    workspaces,
    workspace,
}: {
    workspaces: TeacherWorkspace[];
    workspace: string | undefined;
    keyStatus: "ready" | "disabled" | "unavailable";
    keyNotice: ReactNode;
    data: TeacherClassList;
    error?: string;
    registrationKeys?: TeacherRegistrationKey[];
}) {
    const names = new Map(workspaces.map((item) => [item.organizationId, item.name]));
    const writable = new Set(workspaces.filter((item) => item.canCreate).map(classWorkspaceId));
    const classes = data.classes.map((item) => ({
        ...item,
        canWrite: writable.has(teacherClassWorkspaceId(item)),
        ownership:
            item.workspaceType === "organization" && item.organizationId
                ? `组织 · ${names.get(item.organizationId) ?? item.organizationId}`
                : item.workspaceType === "personal"
                  ? "个人工作空间"
                  : "历史班级 · 归属待确认",
    }));
    const learners = classes.reduce((total, item) => total + item.memberCount, 0);

    return (
        <div className="flex w-full flex-col gap-8 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <header className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
                <div className="flex min-w-0 flex-col gap-2">
                    <p className="flex items-center gap-2 text-sm font-medium text-primary">
                        <GraduationCap aria-hidden="true" />
                        班级教学
                    </p>
                    <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">我的班级</h1>
                    <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                        查看授课班级的学习进度，并为班级安排课程版本与开放时间。
                    </p>
                </div>
                {classes.length ? (
                    <div
                        aria-label="班级统计"
                        className="grid w-full shrink-0 grid-cols-2 divide-x rounded-xl border bg-card sm:max-w-md xl:w-96">
                        <div className="flex items-center gap-3 px-4 py-3 sm:px-5">
                            <GraduationCap aria-hidden="true" className="text-primary" />
                            <div className="flex flex-col gap-0.5">
                                <span className="text-xl font-semibold tabular-nums">{classes.length}</span>
                                <span className="text-xs text-muted-foreground">授课班级</span>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 px-4 py-3 sm:px-5">
                            <UsersRound aria-hidden="true" className="text-muted-foreground" />
                            <div className="flex flex-col gap-0.5">
                                <span className="text-xl font-semibold tabular-nums">{learners}</span>
                                <span className="text-xs text-muted-foreground">在册学员</span>
                            </div>
                        </div>
                    </div>
                ) : null}
            </header>

            {error ? <TeacherQueryError title="班级数据暂时无法读取">{error}</TeacherQueryError> : null}

            {!error ? (
                <>
                    {workspaces.length > 0 ? <ClassWorkspace workspace={workspace} choices={workspaces} /> : null}
                    {keyNotice}
                    {keyStatus === "ready" ? (
                        <RegistrationKeys
                            classes={classes.filter((item) => item.canWrite).map((item) => ({ ...item, name: `${item.name} · ${item.ownership}` }))}
                            keys={registrationKeys}
                        />
                    ) : keyStatus === "disabled" ? (
                        <p className="text-sm text-muted-foreground">当前没有可管理注册 Key 的教学授权。</p>
                    ) : null}
                </>
            ) : null}

            {classes.length === 0 && !error ? (
                <Empty className="min-h-64 rounded-xl border border-dashed">
                    <EmptyHeader>
                        <span className="mb-2 grid size-11 place-items-center rounded-lg bg-muted text-muted-foreground">
                            <GraduationCap aria-hidden="true" />
                        </span>
                        <EmptyTitle>当前没有负责的班级</EmptyTitle>
                        <EmptyDescription>在有授权的工作空间创建班级，或联系管理员分配授课班级。</EmptyDescription>
                    </EmptyHeader>
                </Empty>
            ) : null}

            <div className="flex flex-col gap-10">
                {classes.map((classItem) => {
                    const status = classStatusLabel(classItem.status);
                    return (
                        <section aria-labelledby={`class-${classItem.id}`} className="flex flex-col gap-6" key={classItem.id}>
                            <header className="flex flex-wrap items-start justify-between gap-4 border-b pb-5">
                                <div className="flex min-w-0 items-start gap-3">
                                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                                        <UsersRound aria-hidden="true" />
                                    </span>
                                    <div className="flex min-w-0 flex-col gap-1">
                                        <h2 className="text-xl font-semibold" id={`class-${classItem.id}`}>
                                            {classItem.name}
                                        </h2>
                                        <p className="text-sm text-muted-foreground">
                                            {classItem.ownership} · {classItem.memberCount} 名学员 · 班级时区:{" "}
                                            {classItem.timezone}
                                        </p>
                                    </div>
                                </div>
                                <Badge variant={status.tone}>{status.label}</Badge>
                            </header>

                            <div className="grid gap-8 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] xl:gap-10">
                                <div className="min-w-0">
                                    <h3 className="mb-3 text-sm font-semibold">学员进度</h3>
                                    {classItem.learners.length ? (
                                        <ul className="flex flex-col divide-y divide-border border-y">
                                            {classItem.learners.map((learner) => (
                                                <li className="flex flex-col gap-2 py-3" key={learner.studentId}>
                                                    <div className="flex items-center justify-between gap-3 text-sm">
                                                        <span className="truncate font-medium">{learner.name}</span>
                                                        <span className="shrink-0 text-muted-foreground tabular-nums">
                                                            {learner.done}/{learner.total}（{learner.percent}%）
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-3">
                                                        <Progress
                                                            aria-label={`${learner.name}必修完成率 ${learner.percent}%`}
                                                            className="flex-1"
                                                            value={learner.percent}
                                                        />
                                                        <span className="shrink-0 text-xs text-muted-foreground">
                                                            草稿 {learner.drafts}
                                                        </span>
                                                    </div>
                                                </li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <Empty className="min-h-32 rounded-lg border border-dashed">
                                            <EmptyHeader>
                                                <EmptyTitle>此班级暂无学员</EmptyTitle>
                                                <EmptyDescription>管理员分配学员后，进度会显示在这里。</EmptyDescription>
                                            </EmptyHeader>
                                        </Empty>
                                    )}
                                </div>

                                <div className="min-w-0">
                                    <h3 className="mb-3 text-sm font-semibold">课程安排</h3>
                                    {classItem.offerings.length ? (
                                        <ul className="flex flex-col">
                                            {classItem.offerings.map((offering) => (
                                                <li key={offering.id}>
                                                    {!classItem.canWrite ? (
                                                        <p className="py-3">
                                                            {offering.name} · {offering.versionTitle} · v
                                                            {offering.versionNumber}
                                                        </p>
                                                    ) : (
                                                        <Collapsible>
                                                            <CollapsibleTrigger className="flex min-h-12 w-full items-center justify-between gap-3 border-y px-4 py-3 text-start transition-colors hover:bg-muted/50 [&[data-panel-open]>svg]:rotate-180">
                                                                <span className="flex min-w-0 flex-col gap-0.5">
                                                                    <span className="truncate font-medium">
                                                                        {offering.name}
                                                                    </span>
                                                                    <span className="truncate text-xs text-muted-foreground">
                                                                        {offering.versionTitle} · v{offering.versionNumber} ·
                                                                        开放与截止设置
                                                                    </span>
                                                                </span>
                                                                <ChevronDown
                                                                    aria-hidden="true"
                                                                    className="shrink-0 text-muted-foreground transition-transform"
                                                                />
                                                            </CollapsibleTrigger>
                                                            <CollapsibleContent keepMounted>
                                                                <div className="py-5">
                                                                    <OfferingRulesForm
                                                                        classTimezone={classItem.timezone}
                                                                        offering={offering}
                                                                    />
                                                                </div>
                                                            </CollapsibleContent>
                                                        </Collapsible>
                                                    )}
                                                </li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <Empty className="min-h-32 rounded-lg border border-dashed">
                                            <EmptyHeader>
                                                <EmptyTitle>此班级尚无课程安排</EmptyTitle>
                                                {classItem.canWrite && (
                                                    <EmptyDescription>在下方选择已发布的课程版本创建安排。</EmptyDescription>
                                                )}
                                            </EmptyHeader>
                                        </Empty>
                                    )}

                                    {classItem.canWrite && (
                                        <Collapsible className="mt-4 rounded-xl border border-dashed">
                                            <CollapsibleTrigger className="flex min-h-12 w-full items-center justify-center gap-2 px-4 text-sm font-medium [&[data-panel-open]>svg]:rotate-180">
                                                <FilePlus2 aria-hidden="true" />
                                                为班级创建课程安排
                                                <ChevronDown
                                                    aria-hidden="true"
                                                    className="text-muted-foreground transition-transform"
                                                />
                                            </CollapsibleTrigger>
                                            <CollapsibleContent keepMounted>
                                                <div className="border-t p-5">
                                                    <CreateOfferingForm
                                                        classId={classItem.id}
                                                        defaultTimezone={classItem.timezone}
                                                        versions={data.assignableVersions}
                                                    />
                                                </div>
                                            </CollapsibleContent>
                                        </Collapsible>
                                    )}
                                </div>
                            </div>
                        </section>
                    );
                })}
            </div>
        </div>
    );
}
