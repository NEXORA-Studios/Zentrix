import { Boxes, ChevronDown, Cpu, Gauge, MemoryStick, Server, ServerCrash, ShieldCheck, ShieldX } from "lucide-react";

import type { AdminRuntime } from "@zentrix/api-client/types";
import { Badge } from "@zentrix/ui/components/badge";
import { CodeBlock, CodeBlockContent } from "@zentrix/ui/components/code-block";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@zentrix/ui/components/collapsible";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/ui/components/empty";
import { Progress } from "@zentrix/ui/components/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@zentrix/ui/components/table";
import { EnvironmentForm, EnvironmentStatusForm, RuntimeSettingForm } from "@/components/runtime-forms";
import {
    environmentStatusLabel,
    formatBytesMiB,
    formatDateTime,
    nodeStatusLabel,
    percent,
    queueStatusLabel,
    stringify,
} from "@/lib/format";

export function ModeratorRuntime({ data }: { data: AdminRuntime }) {
    const environments = data.environments;
    const nodes = data.nodes;
    const healthyNodes = nodes.filter((node) => node.status === "healthy").length;
    const queue = data.queue;
    const queued = queue.filter((item) => item.status === "queued").length;
    const failures = queue.filter((item) => item.status === "system_failure").length;

    return (
        <div className="flex w-full flex-col gap-10 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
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

            <section aria-labelledby="environments-title" className="min-w-0">
                <div className="mb-4 flex flex-col gap-1">
                    <h2 className="text-lg font-semibold" id="environments-title">
                        受管环境
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        环境需要置为 active 才会被执行闸门接受；启用与停用都会写入审计事件。
                    </p>
                </div>
                {environments.length ? (
                    <ul className="flex flex-col">
                        {environments.map((environment) => {
                            const status = environmentStatusLabel(environment.status);
                            return (
                                <li key={environment.environmentKey}>
                                    <Collapsible>
                                        <CollapsibleTrigger className="flex min-h-12 w-full items-center justify-between gap-3 border-y py-3 text-start transition-colors hover:bg-muted/50 [&[data-panel-open]>svg]:rotate-180">
                                            <span className="flex min-w-0 flex-wrap items-center gap-2">
                                                <span className="font-mono text-sm font-medium">
                                                    {environment.environmentKey}
                                                </span>
                                                <span className="text-sm text-muted-foreground">{environment.displayName}</span>
                                                <Badge variant={status.tone}>{status.label}</Badge>
                                            </span>
                                            <ChevronDown
                                                aria-hidden="true"
                                                className="shrink-0 text-muted-foreground transition-transform"
                                            />
                                        </CollapsibleTrigger>
                                        <CollapsibleContent>
                                            <div className="flex flex-col gap-4 py-4">
                                                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                                                    <div className="flex flex-col gap-0.5">
                                                        <dt className="text-muted-foreground">类别</dt>
                                                        <dd className="font-mono text-xs">{environment.category}</dd>
                                                    </div>
                                                    <div className="flex flex-col gap-0.5">
                                                        <dt className="text-muted-foreground">Python 版本</dt>
                                                        <dd className="font-mono text-xs">
                                                            {environment.pythonVersion || "—"}
                                                        </dd>
                                                    </div>
                                                    <div className="flex flex-col gap-0.5 sm:col-span-2">
                                                        <dt className="text-muted-foreground">镜像摘要</dt>
                                                        <dd className="font-mono text-xs break-all">
                                                            {environment.imageDigest || "—"}
                                                        </dd>
                                                    </div>
                                                    <div className="flex flex-col gap-0.5">
                                                        <dt className="text-muted-foreground">登记时间</dt>
                                                        <dd>{formatDateTime(environment.createdAt) ?? "—"}</dd>
                                                    </div>
                                                    <div className="flex flex-col gap-0.5">
                                                        <dt className="text-muted-foreground">停用时间</dt>
                                                        <dd>{formatDateTime(environment.retiredAt) ?? "—"}</dd>
                                                    </div>
                                                </dl>
                                                <div className="flex flex-col gap-2">
                                                    <p className="text-sm font-medium">锁定依赖</p>
                                                    <CodeBlock size="sm">
                                                        <CodeBlockContent wrap>
                                                            {stringify(environment.dependencyLock, "—")}
                                                        </CodeBlockContent>
                                                    </CodeBlock>
                                                </div>
                                                <div className="flex flex-col gap-3 border-t pt-4">
                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                        <p className="text-sm font-medium">环境状态</p>
                                                        <Badge variant={status.tone}>{status.label}</Badge>
                                                    </div>
                                                    <EnvironmentStatusForm
                                                        displayName={environment.displayName}
                                                        environmentKey={environment.environmentKey}
                                                        status={environment.status}
                                                    />
                                                </div>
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
                            <EmptyTitle>没有受管环境</EmptyTitle>
                            <EmptyDescription>使用下方表单登记第一个 Python 环境。</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                )}

                <Collapsible className="mt-4 rounded-xl border border-dashed">
                    <CollapsibleTrigger className="flex min-h-12 w-full items-center justify-center gap-2 px-4 text-sm font-medium [&[data-panel-open]>svg]:rotate-180">
                        <Boxes aria-hidden="true" />
                        登记新环境
                        <ChevronDown aria-hidden="true" className="text-muted-foreground transition-transform" />
                    </CollapsibleTrigger>
                    <CollapsibleContent keepMounted>
                        <div className="border-t p-5">
                            <EnvironmentForm />
                        </div>
                    </CollapsibleContent>
                </Collapsible>
            </section>

            <section aria-labelledby="nodes-title" className="min-w-0 border-t pt-8">
                <div className="mb-4 flex flex-col gap-1">
                    <h2 className="text-lg font-semibold" id="nodes-title">
                        执行节点
                    </h2>
                    <p className="text-sm text-muted-foreground">节点需通过安全证明与心跳校验后才会领取任务。</p>
                </div>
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
            </section>

            <section aria-labelledby="queue-title" className="min-w-0 border-t pt-8">
                <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                    <div className="flex flex-col gap-1">
                        <h2 className="text-lg font-semibold" id="queue-title">
                            测试队列
                        </h2>
                        <p className="text-sm text-muted-foreground">排队、执行中与平台故障的提交（最多 100 条）。</p>
                    </div>
                    {failures ? (
                        <Badge variant="destructive">
                            <ServerCrash aria-hidden="true" data-icon="inline-start" />
                            {failures} 项平台故障需要检查
                        </Badge>
                    ) : null}
                </div>
                {queue.length ? (
                    <ul className="flex flex-col divide-y divide-border border-y">
                        {queue.map((item) => {
                            const status = queueStatusLabel(item.status);
                            return (
                                <li className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm" key={item.id}>
                                    <span className="flex min-w-0 flex-col gap-0.5">
                                        <span className="font-medium">{item.offeringName ?? "未知安排"}</span>
                                        <span className="font-mono text-xs text-muted-foreground">
                                            {item.id.slice(0, 8)}… · {formatDateTime(item.createdAt) ?? "—"}
                                        </span>
                                    </span>
                                    <Badge variant={status.tone}>{status.label}</Badge>
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <Empty className="min-h-36 rounded-xl border border-dashed">
                        <EmptyHeader>
                            <EmptyTitle>队列中没有提交</EmptyTitle>
                            <EmptyDescription>学员提交实训后，自动测试任务会进入队列。</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                )}
            </section>

            <section aria-labelledby="runtime-settings-title" className="flex flex-col gap-5 border-t pt-8">
                <div className="flex flex-col gap-1">
                    <h2 className="text-lg font-semibold" id="runtime-settings-title">
                        运行配置
                    </h2>
                    <p className="text-sm text-muted-foreground">修改配置需要填写原因，操作会记录到审计日志。</p>
                </div>
                <div className="max-w-3xl">
                    <RuntimeSettingForm settings={data.settings} />
                </div>
            </section>
        </div>
    );
}
