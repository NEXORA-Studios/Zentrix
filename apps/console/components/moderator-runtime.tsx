"use client";

import Link from "next/link";
import { Boxes, ChevronRight, Cpu, Gauge, MemoryStick, Server, ServerCrash, ShieldCheck, ShieldX } from "lucide-react";

import type { AdminRuntime } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";
import { Progress } from "@zentrix/package-shadcn_ui/components/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@zentrix/package-shadcn_ui/components/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@zentrix/package-shadcn_ui/components/tabs";
import { EnvironmentForm } from "@/components/runtime-forms";
import { RuntimeSettingsPanel } from "@/components/moderator-runtime-settings";
import { ModeratorItemDialog } from "@/components/moderator-item-dialog";
import {
    environmentStatusLabel,
    formatBytesMiB,
    formatDateTime,
    nodeStatusLabel,
    percent,
    queueStatusLabel,
} from "@/lib/format";

export function ModeratorRuntime({ data }: { data: AdminRuntime }) {
    const environments = data.environments;
    const nodes = data.nodes;
    const healthyNodes = nodes.filter((node) => node.status === "healthy").length;
    const queue = data.queue;
    const queued = queue.filter((item) => item.status === "queued").length;
    const failures = queue.filter((item) => item.status === "system_failure").length;

    return (
        <div className="flex w-full flex-col gap-8 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <header className="flex flex-col gap-2">
                <p className="flex items-center gap-2 text-sm font-medium text-primary">
                    <Server aria-hidden="true" />
                    运行与执行
                </p>
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">环境与运行</h1>
                <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                    维护版本化 Python 环境，查看执行节点与自动测试队列状态。
                </p>
            </header>

            <section
                aria-label="运行指标"
                className="grid grid-cols-1 divide-y rounded-xl border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                <div className="flex items-center gap-4 px-5 py-4 sm:px-6">
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                        <Boxes aria-hidden="true" />
                    </span>
                    <div className="flex flex-col gap-0.5">
                        <p className="text-2xl font-semibold tabular-nums">{environments.length}</p>
                        <p className="text-sm text-muted-foreground">受管环境</p>
                    </div>
                </div>
                <div className="flex items-center gap-4 px-5 py-4 sm:px-6">
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                        <Cpu aria-hidden="true" />
                    </span>
                    <div className="flex flex-col gap-0.5">
                        <p className="text-2xl font-semibold tabular-nums">
                            {healthyNodes}
                            <span className="text-base font-medium text-muted-foreground"> / {nodes.length}</span>
                        </p>
                        <p className="text-sm text-muted-foreground">健康执行节点</p>
                    </div>
                </div>
                <div className="flex items-center gap-4 px-5 py-4 sm:px-6">
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                        <Gauge aria-hidden="true" />
                    </span>
                    <div className="flex flex-col gap-0.5">
                        <p className="text-2xl font-semibold tabular-nums">
                            {data.jobLimit}
                            <span className="text-base font-medium text-muted-foreground"> · {queued} 排队</span>
                        </p>
                        <p className="text-sm text-muted-foreground">并发上限 / 测试队列</p>
                        <p className="text-xs text-muted-foreground">上限在领取任务时强制生效。</p>
                    </div>
                </div>
            </section>

            <Tabs className="min-w-0 gap-6" defaultValue="environments">
                <TabsList aria-label="运行管理分区" className="min-h-11 w-full max-w-full flex-wrap" variant="line">
                    <TabsTrigger className="min-h-11 px-4" value="environments">
                        受管环境（{environments.length}）
                    </TabsTrigger>
                    <TabsTrigger className="min-h-11 px-4" value="nodes">
                        执行节点（{nodes.length}）
                    </TabsTrigger>
                    <TabsTrigger className="min-h-11 px-4" value="queue">
                        测试队列（{queue.length}）
                    </TabsTrigger>
                    <TabsTrigger className="min-h-11 px-4" value="settings">
                        运行配置
                    </TabsTrigger>
                </TabsList>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="environments">
                    <div className="flex min-w-0 flex-col gap-4">
                        <p className="text-sm text-muted-foreground">
                            环境需要置为 active 才会被执行闸门接受；启用与停用都会写入审计事件。
                        </p>
                        {environments.length ? (
                            <ul className="flex flex-col">
                                {environments.map((environment) => {
                                    const status = environmentStatusLabel(environment.status);
                                    return (
                                        <li key={environment.environmentKey}>
                                            <Link
                                                className="flex min-h-12 w-full items-center justify-between gap-3 border-y px-4 py-3 transition-colors hover:bg-muted/50"
                                                href={`/portal/runtime/environments/${encodeURIComponent(environment.environmentKey)}`}>
                                                <span className="flex min-w-0 flex-wrap items-center gap-2">
                                                    <span className="font-mono text-sm font-medium">
                                                        {environment.environmentKey}
                                                    </span>
                                                    <span className="text-sm text-muted-foreground">
                                                        {environment.displayName}
                                                    </span>
                                                    <Badge variant={status.tone}>{status.label}</Badge>
                                                </span>
                                                <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : (
                            <Empty className="min-h-40 rounded-xl border border-dashed">
                                <EmptyHeader>
                                    <EmptyTitle>没有受管环境</EmptyTitle>
                                    <EmptyDescription>使用下方按钮登记第一个 Python 环境。</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}

                        <ModeratorItemDialog
                            title="登记新环境"
                            description="登记完成后会以未验证状态保存。"
                            trigger={
                                <>
                                    <Boxes aria-hidden="true" />
                                    <span>登记新环境</span>
                                </>
                            }
                            className="mt-2 justify-center rounded-xl border border-dashed font-medium">
                            <EnvironmentForm />
                        </ModeratorItemDialog>
                    </div>
                </TabsContent>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="nodes">
                    <div className="flex min-w-0 flex-col gap-4">
                        <p className="text-sm text-muted-foreground">节点需通过安全证明与心跳校验后才会领取任务。</p>
                        {nodes.length ? (
                            <div className="rounded-xl border">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>节点</TableHead>
                                            <TableHead>状态</TableHead>
                                            <TableHead>CPU</TableHead>
                                            <TableHead>内存</TableHead>
                                            <TableHead>并发</TableHead>
                                            <TableHead>隔离证明</TableHead>
                                            <TableHead>最近心跳</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {nodes.map((node) => {
                                            const status = nodeStatusLabel(node.status);
                                            const cpu = percent(node.cpuUsed, node.cpuCapacity);
                                            return (
                                                <TableRow key={node.nodeKey}>
                                                    <TableCell className="whitespace-normal">
                                                        <span className="flex flex-col gap-0.5">
                                                            <span className="font-medium">{node.displayName}</span>
                                                            <span className="font-mono text-xs text-muted-foreground">
                                                                {node.nodeKey}
                                                            </span>
                                                        </span>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant={status.tone}>{status.label}</Badge>
                                                    </TableCell>
                                                    <TableCell className="tabular-nums">
                                                        <span className="flex min-w-24 flex-col gap-1">
                                                            <span className="text-xs text-muted-foreground">
                                                                {node.cpuUsed ?? "—"} / {node.cpuCapacity ?? "—"}
                                                            </span>
                                                            {cpu === null ? null : (
                                                                <Progress aria-label={`CPU 使用率 ${cpu}%`} value={cpu} />
                                                            )}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="text-xs text-muted-foreground tabular-nums">
                                                        <span className="flex items-center gap-1">
                                                            <MemoryStick aria-hidden="true" className="size-3.5" />
                                                            {formatBytesMiB(node.memoryUsedMib, node.memoryCapacityMib)}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="text-xs text-muted-foreground tabular-nums">
                                                        会话 {node.activeSessions ?? "—"} · 测试 {node.activeTests ?? "—"}
                                                    </TableCell>
                                                    <TableCell>
                                                        {node.securityAttested ? (
                                                            <Badge variant="secondary">
                                                                <ShieldCheck aria-hidden="true" data-icon="inline-start" />
                                                                已验证
                                                            </Badge>
                                                        ) : (
                                                            <Badge variant="outline">
                                                                <ShieldX aria-hidden="true" data-icon="inline-start" />
                                                                未验证
                                                            </Badge>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="text-xs text-muted-foreground">
                                                        {formatDateTime(node.lastHeartbeatAt) ?? "—"}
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
                                    <EmptyTitle>没有执行节点已注册</EmptyTitle>
                                    <EmptyDescription>执行节点上线并完成安全校验后会显示在这里。</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}
                    </div>
                </TabsContent>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="queue">
                    <div className="flex min-w-0 flex-col gap-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <p className="text-sm text-muted-foreground">排队、执行中与平台故障的提交（最多 100 条）。</p>
                            {failures ? (
                                <Badge variant="destructive">
                                    <ServerCrash aria-hidden="true" data-icon="inline-start" />
                                    {failures} 项平台故障需要检查
                                </Badge>
                            ) : null}
                        </div>
                        {queue.length ? (
                            <div className="overflow-hidden rounded-xl border">
                                <Table className="min-w-[42rem]">
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>班级安排</TableHead>
                                            <TableHead>状态</TableHead>
                                            <TableHead>提交时间</TableHead>
                                            <TableHead>提交 ID</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {queue.map((item) => {
                                            const status = queueStatusLabel(item.status);
                                            return (
                                                <TableRow key={item.id}>
                                                    <TableCell className="font-medium whitespace-normal">
                                                        {item.offeringName ?? "未知安排"}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant={status.tone}>{status.label}</Badge>
                                                    </TableCell>
                                                    <TableCell className="text-muted-foreground">
                                                        {formatDateTime(item.createdAt) ?? "—"}
                                                    </TableCell>
                                                    <TableCell className="font-mono text-xs text-muted-foreground">
                                                        {item.id.slice(0, 8)}…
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
                                    <EmptyTitle>队列中没有提交</EmptyTitle>
                                    <EmptyDescription>学员提交实训后，自动测试任务会进入队列。</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}
                    </div>
                </TabsContent>

                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="settings">
                    <div className="flex min-w-0 flex-col gap-4">
                        <p className="text-sm text-muted-foreground">修改配置需要填写原因，操作会记录到审计日志。</p>
                        <RuntimeSettingsPanel settings={data.settings} />
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    );
}
