import { Database, History, Settings2, ShieldAlert } from "lucide-react";

import type { AdminSettings } from "@zentrix/api-client/types";
import { Badge } from "@zentrix/ui/components/badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/ui/components/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@zentrix/ui/components/table";
import { RuntimeSettingsPanel } from "@/components/moderator-runtime-settings";
import { auditResultLabel, formatDateTime } from "@/lib/format";

export function ModeratorSettings({ data }: { data: AdminSettings }) {
    const settings = data.settings;
    const events = data.events;

    return (
        <div className="flex w-full flex-col gap-10 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <header className="flex flex-col gap-2">
                <p className="flex items-center gap-2 text-sm font-medium text-primary">
                    <Settings2 aria-hidden="true" />
                    系统设置
                </p>
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">系统设置与审计</h1>
                <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                    查看平台规则、运行配置和管理员操作记录。
                </p>
            </header>

            <div className="grid gap-3 sm:grid-cols-2">
                <section className="flex items-start gap-3 rounded-lg border p-4">
                    <Database aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                    <div className="flex flex-col gap-1">
                        <h2 className="text-sm font-medium">数据保留与备份</h2>
                        <p className="text-sm text-muted-foreground">默认业务数据保留两年；删除需记录原因并二次确认。</p>
                    </div>
                </section>
                <section className="flex items-start gap-3 rounded-lg border p-4">
                    <ShieldAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                    <div className="flex flex-col gap-1">
                        <h2 className="text-sm font-medium">灾备范围</h2>
                        <p className="text-sm text-muted-foreground">
                            小范围试用使用手动备份与恢复验证，不构成公开上线灾备承诺。
                        </p>
                    </div>
                </section>
            </div>

            <section aria-labelledby="settings-title" className="min-w-0 border-t pt-8">
                <div className="mb-4 flex flex-col gap-1">
                    <h2 className="text-lg font-semibold" id="settings-title">
                        运行配置
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        查看当前生效的平台参数；编辑或新增配置会要求填写原因并记录审计。
                    </p>
                </div>
                <RuntimeSettingsPanel settings={settings} />
            </section>

            <section aria-labelledby="audit-title" className="min-w-0 border-t pt-8">
                <div className="mb-4 flex items-center gap-2">
                    <History aria-hidden="true" className="size-4 text-muted-foreground" />
                    <div className="flex flex-col gap-0.5">
                        <h2 className="text-lg font-semibold" id="audit-title">
                            审计事件
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            最近 100 条管理员与系统操作记录，时间按北京时间（Asia/Shanghai）显示。
                        </p>
                    </div>
                </div>
                {events.length ? (
                    <div className="rounded-xl border">
                        <Table className="min-w-[52rem]">
                            <TableHeader>
                                <TableRow>
                                    <TableHead>时间</TableHead>
                                    <TableHead>操作者</TableHead>
                                    <TableHead>动作</TableHead>
                                    <TableHead>对象</TableHead>
                                    <TableHead>结果</TableHead>
                                    <TableHead>原因</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {events.map((event) => {
                                    const result = auditResultLabel(event.result);
                                    return (
                                        <TableRow key={event.id}>
                                            <TableCell className="text-xs text-muted-foreground">
                                                {formatDateTime(event.createdAt) ?? "—"}
                                            </TableCell>
                                            <TableCell className="text-xs">{event.actorName ?? "系统"}</TableCell>
                                            <TableCell className="font-mono text-xs">{event.action}</TableCell>
                                            <TableCell className="text-xs">
                                                <span className="flex flex-col gap-0.5">
                                                    <span>{event.objectType}</span>
                                                    {event.objectId ? (
                                                        <span className="font-mono text-[0.7rem] text-muted-foreground">
                                                            {event.objectId.slice(0, 8)}…
                                                        </span>
                                                    ) : null}
                                                </span>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant={result.tone}>{result.label}</Badge>
                                            </TableCell>
                                            <TableCell
                                                className="max-w-64 truncate text-xs text-muted-foreground"
                                                title={event.reason ?? undefined}>
                                                {event.reason ?? "—"}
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
                            <EmptyTitle>没有审计记录</EmptyTitle>
                            <EmptyDescription>管理员操作后会自动记录在这里。</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                )}
            </section>
        </div>
    );
}
