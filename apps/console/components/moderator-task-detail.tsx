"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import type { AdminVersionDetail } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { buttonVariants } from "@zentrix/package-shadcn_ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@zentrix/package-shadcn_ui/components/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@zentrix/package-shadcn_ui/components/tabs";
import { cn } from "@zentrix/package-shadcn_ui/lib/utils";

import { MarkdownContent } from "@/components/markdown-content";
import { countNotebookCells, JsonCell, NotebookPreview, TestConfigView } from "@/components/notebook-preview";
import { formatDateTime } from "@/lib/format";

type RubricCriterion = { id: string; label: string; maxScore: number | null };

function isRecord(value: unknown): value is Record<string, unknown> {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function readRubric(value: unknown): RubricCriterion[] {
    if (!isRecord(value) || !Array.isArray(value.criteria)) return [];
    return value.criteria.flatMap((criterion) => {
        if (!isRecord(criterion)) return [];
        const score = typeof criterion.max_score === "number" ? criterion.max_score : Number(criterion.max_score);
        return [
            {
                id: String(criterion.id ?? "—"),
                label: String(criterion.label ?? "—"),
                maxScore: Number.isFinite(score) ? score : null,
            },
        ];
    });
}

function RubricView({ value, id }: { value: unknown; id: string }) {
    const criteria = readRubric(value);
    if (!criteria.length) return <JsonCell id={id} value={value} />;

    const total = criteria.reduce((sum, criterion) => sum + (criterion.maxScore ?? 0), 0);
    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{criteria.length} 个评分项</Badge>
                <span className="text-sm text-muted-foreground">总分 {total} 分</span>
            </div>
            <div className="overflow-hidden rounded-xl border">
                <Table className="min-w-[30rem]">
                    <TableHeader>
                        <TableRow>
                            <TableHead>评分项 ID</TableHead>
                            <TableHead>评分项</TableHead>
                            <TableHead className="text-end">分值</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {criteria.map((criterion, index) => (
                            <TableRow key={`${criterion.id}-${index}`}>
                                <TableCell className="font-mono text-xs whitespace-normal">{criterion.id}</TableCell>
                                <TableCell className="whitespace-normal">{criterion.label}</TableCell>
                                <TableCell className="text-end tabular-nums">{criterion.maxScore ?? "—"}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
            <details className="group">
                <summary className="w-fit cursor-pointer text-sm text-muted-foreground transition-colors hover:text-foreground">
                    查看原始 JSON
                </summary>
                <div className="mt-3">
                    <JsonCell id={`${id}-raw`} value={value} />
                </div>
            </details>
        </div>
    );
}

export function ModeratorTaskDetail({
    detail,
    task,
}: {
    detail: AdminVersionDetail;
    task: AdminVersionDetail["tasks"][number];
}) {
    const cellCount = countNotebookCells(task.notebookTemplate);

    return (
        <div className="flex w-full flex-col gap-8 px-5 py-8 md:gap-10 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <Link
                className={cn(buttonVariants({ variant: "ghost", className: "min-h-11 w-fit px-2" }))}
                href={`/portal/courses/${detail.version.id}`}>
                <ArrowLeft aria-hidden="true" data-icon="inline-start" />
                返回版本审核
            </Link>

            <header className="flex flex-col gap-3 border-b pb-7">
                <p className="text-sm text-muted-foreground">
                    {detail.course.title} · 第 {detail.version.versionNumber} 版 · 负责人 {detail.version.ownerName}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{task.title}</h1>
                    <Badge variant={task.required ? "outline" : "secondary"}>{task.required ? "必修" : "选修"}</Badge>
                    <Badge variant="secondary">{cellCount} 个 Notebook 单元</Badge>
                </div>
            </header>

            <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div className="flex flex-col gap-1">
                    <dt className="text-muted-foreground">开放时间</dt>
                    <dd>{formatDateTime(task.availableFrom) ?? "不限制"}</dd>
                </div>
                <div className="flex flex-col gap-1">
                    <dt className="text-muted-foreground">截止时间</dt>
                    <dd>{formatDateTime(task.dueAt) ?? "不限制"}</dd>
                </div>
                <div className="flex min-w-0 flex-col gap-1">
                    <dt className="text-muted-foreground">实训标识</dt>
                    <dd className="font-mono break-all">{task.slug}</dd>
                </div>
                <div className="flex min-w-0 flex-col gap-1">
                    <dt className="text-muted-foreground">运行环境</dt>
                    <dd className="font-mono break-all">{task.environmentKey ?? "未设置"}</dd>
                </div>
            </dl>

            <Tabs className="min-w-0 gap-6" defaultValue="instructions">
                <TabsList aria-label="实训审阅分区" className="min-h-11 w-full max-w-full flex-wrap" variant="line">
                    <TabsTrigger className="min-h-11 px-4" value="instructions">
                        实训说明
                    </TabsTrigger>
                    <TabsTrigger className="min-h-11 px-4" value="notebook">
                        Notebook 模板
                    </TabsTrigger>
                    <TabsTrigger className="min-h-11 px-4" value="tests">
                        自动测试
                    </TabsTrigger>
                    <TabsTrigger className="min-h-11 px-4" value="rubric">
                        评分量规
                    </TabsTrigger>
                </TabsList>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="instructions">
                    {task.instructionsMarkdown ? (
                        <section aria-label="实训说明" className="rounded-xl border px-5 py-6 sm:px-6 sm:py-7">
                            <MarkdownContent source={task.instructionsMarkdown} />
                        </section>
                    ) : (
                        <Empty className="min-h-40 rounded-xl border border-dashed">
                            <EmptyHeader>
                                <EmptyTitle>没有实训说明</EmptyTitle>
                                <EmptyDescription>教师尚未填写任务说明。</EmptyDescription>
                            </EmptyHeader>
                        </Empty>
                    )}
                </TabsContent>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="notebook">
                    <div className="flex flex-col gap-4">
                        <p className="text-sm text-muted-foreground">
                            模板会原样下发给学员；标记「学员填写」的单元可由学员编辑。
                        </p>
                        <NotebookPreview notebook={task.notebookTemplate} />
                    </div>
                </TabsContent>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="tests">
                    <TestConfigView config={task.testConfig} id={`task-tests-${task.id}`} />
                </TabsContent>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="rubric">
                    <RubricView id={`task-rubric-${task.id}`} value={task.gradingRubric} />
                </TabsContent>
            </Tabs>
        </div>
    );
}
