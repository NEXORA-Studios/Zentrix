"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";

import { ModeratorItemDialog } from "@/components/moderator-item-dialog";
import { OfferingStatusForm } from "@/components/course-actions";
import { offeringStatusLabel } from "@/lib/format";
import type { AdminVersionDetail } from "@zentrix/package-api_client/types";

const rowClassName =
    "flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-start transition-colors outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset";

export function LessonReviewList({ lessons, versionId }: { lessons: AdminVersionDetail["lessons"]; versionId: string }) {
    if (!lessons.length) {
        return (
            <Empty className="min-h-40 rounded-xl border border-dashed">
                <EmptyHeader>
                    <EmptyTitle>没有章节</EmptyTitle>
                    <EmptyDescription>此版本还没有章节内容。</EmptyDescription>
                </EmptyHeader>
            </Empty>
        );
    }

    return (
        <ul className="flex flex-col divide-y divide-border border-y">
            {lessons.map((lesson) => (
                <li key={lesson.id}>
                    <Link
                        aria-label={`审阅章节：${lesson.title}`}
                        className={rowClassName}
                        href={`/portal/courses/${versionId}/lessons/${encodeURIComponent(lesson.slug)}`}>
                        <span className="flex min-w-0 flex-wrap items-center gap-2">
                            <span className="text-xs text-muted-foreground tabular-nums">
                                {String(lesson.position).padStart(2, "0")}
                            </span>
                            <span className="font-medium">{lesson.title}</span>
                            <Badge variant={lesson.required ? "outline" : "secondary"}>
                                {lesson.required ? "必修" : "选修"}
                            </Badge>
                            <Badge variant={lesson.check ? "secondary" : "outline"}>
                                {lesson.check ? `${lesson.check.questions.length} 题检测` : "未配置检测"}
                            </Badge>
                            <span className="font-mono text-xs text-muted-foreground">{lesson.slug}</span>
                        </span>
                        <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
                    </Link>
                </li>
            ))}
        </ul>
    );
}

export function TaskReviewList({ tasks, versionId }: { tasks: AdminVersionDetail["tasks"]; versionId: string }) {
    if (!tasks.length) {
        return (
            <Empty className="min-h-40 rounded-xl border border-dashed">
                <EmptyHeader>
                    <EmptyTitle>没有实训任务</EmptyTitle>
                    <EmptyDescription>此版本还没有 Notebook 实训。</EmptyDescription>
                </EmptyHeader>
            </Empty>
        );
    }

    return (
        <ul className="flex flex-col divide-y divide-border border-y">
            {tasks.map((task) => (
                <li key={task.id}>
                    <Link
                        aria-label={`审阅实训：${task.title}`}
                        className={rowClassName}
                        href={`/portal/courses/${versionId}/tasks/${encodeURIComponent(task.slug)}`}>
                        <span className="flex min-w-0 flex-wrap items-center gap-2">
                            <span className="text-xs text-muted-foreground tabular-nums">
                                {String(task.position).padStart(2, "0")}
                            </span>
                            <span className="font-medium">{task.title}</span>
                            <Badge variant={task.required ? "outline" : "secondary"}>{task.required ? "必修" : "选修"}</Badge>
                            <span className="font-mono text-xs text-muted-foreground">
                                {task.environmentKey ?? "未设置环境"}
                            </span>
                        </span>
                        <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
                    </Link>
                </li>
            ))}
        </ul>
    );
}

export function OfferingStatusList({ offerings }: { offerings: AdminVersionDetail["offerings"] }) {
    if (!offerings.length) return <p className="text-sm text-muted-foreground">此版本还没有被任何班级使用。</p>;
    return (
        <ul className="flex flex-col divide-y divide-border border-y">
            {offerings.map((offering) => {
                const status = offeringStatusLabel(offering.status);
                return (
                    <li key={offering.id}>
                        <ModeratorItemDialog
                            title={`管理班级安排：${offering.name}`}
                            description="紧急禁用会停止此安排的学习访问与自动测试。"
                            trigger={
                                <span className="flex min-w-0 flex-wrap items-center gap-2">
                                    <span className="font-medium">{offering.name}</span>
                                    <span className="text-sm text-muted-foreground">
                                        {offering.className} · {offering.timezone}
                                    </span>
                                    <Badge variant={status.tone}>{status.label}</Badge>
                                </span>
                            }>
                            <OfferingStatusForm offeringId={offering.id} status={offering.status} />
                        </ModeratorItemDialog>
                    </li>
                );
            })}
        </ul>
    );
}
