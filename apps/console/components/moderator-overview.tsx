import Link from "next/link";
import {
    ArrowRight,
    BookOpenCheck,
    CircleAlert,
    Database,
    Gauge,
    LayoutDashboard,
    ListChecks,
    ShieldCheck,
    UsersRound,
} from "lucide-react";

import type { AdminOverview } from "@zentrix/package-api_client/types";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { buttonVariants } from "@zentrix/package-shadcn_ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";
import { cn } from "@zentrix/package-shadcn_ui/lib/utils";
import { formatDateTime, queueStatusLabel, serviceStatusLabel } from "@/lib/format";

const SERVICE_LABELS: Record<string, string> = {
    database: "数据库",
    execution: "执行节点",
    queue: "自动测试队列",
};

/** API 返回的服务说明是英文短句；这里换成面向管理员的中文描述。 */
function serviceNote(service: { name: string; note: string }) {
    if (service.name === "database") return "管理查询已完成";
    if (service.name === "execution") {
        const limit = /(\d+)\s+concurrent jobs/i.exec(service.note)?.[1];
        return limit ? `${limit} 个并发任务上限` : "执行节点按并发上限领取任务";
    }
    if (service.name === "queue") {
        const pending = /(\d+)\s+pending/i.exec(service.note)?.[1];
        return pending ? `队列中 ${pending} 项等待执行` : "队列暂无等待任务";
    }
    return service.note;
}

export function ModeratorOverview({ overview, error }: { overview: AdminOverview | null; error?: string }) {
    const metrics = overview?.metrics;
    const services = overview?.services ?? [];
    const queue = overview?.queue ?? [];
    const events = overview?.recentEvents ?? [];

    const metricItems = [
        {
            label: "启用学员",
            value: metrics?.students ?? 0,
            icon: <UsersRound aria-hidden="true" />,
            href: "/portal/users",
            note: "账号与角色管理",
        },
        {
            label: "启用教师",
            value: metrics?.teachers ?? 0,
            icon: <ShieldCheck aria-hidden="true" />,
            href: "/portal/users",
            note: "授课与课程作者",
        },
        {
            label: "进行中班级",
            value: metrics?.classes ?? 0,
            icon: <LayoutDashboard aria-hidden="true" />,
            href: "/portal/classes",
            note: "班级成员与安排",
        },
        {
            label: "待审核课程",
            value: metrics?.review ?? 0,
            icon: <BookOpenCheck aria-hidden="true" />,
            href: "/portal/courses",
            note: "等待审核的版本",
        },
    ];

    return (
        <div className="flex w-full flex-col gap-8 px-5 py-8 md:gap-10 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <header className="flex flex-col gap-2">
                <p className="flex items-center gap-2 text-sm font-medium text-primary">
                    <LayoutDashboard aria-hidden="true" />
                    平台管理
                </p>
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">平台概览</h1>
                <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                    查看平台账号、课程审核进度与执行服务状态。
                </p>
            </header>

            {error ? (
                <ToastAlert role="alert" variant="destructive">
                    <CircleAlert aria-hidden="true" />
                    <AlertTitle>平台数据暂时无法读取</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </ToastAlert>
            ) : null}

            {metrics ? (
                <section
                    aria-label="平台指标"
                    className="grid grid-cols-2 divide-x divide-y rounded-xl border bg-card lg:grid-cols-4 lg:divide-y-0">
                    {metricItems.map((item) => (
                        <Link
                            className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-muted/50 sm:px-6"
                            href={item.href}
                            key={item.label}>
                            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                                {item.icon}
                            </span>
                            <span className="flex min-w-0 flex-col gap-0.5">
                                <span className="text-2xl font-semibold tabular-nums">{item.value}</span>
                                <span className="text-sm text-muted-foreground">{item.label}</span>
                                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                    {item.note}
                                    <ArrowRight
                                        aria-hidden="true"
                                        className="size-3 transition-transform group-hover:translate-x-0.5"
                                    />
                                </span>
                            </span>
                        </Link>
                    ))}
                </section>
            ) : null}

            {overview ? (
                <div className="grid gap-8 xl:grid-cols-[minmax(0,1.2fr)_minmax(19rem,0.8fr)] xl:gap-10">
                    <section aria-labelledby="runtime-title" className="min-w-0">
                        <div className="mb-4 flex items-end justify-between gap-4">
                            <div className="flex flex-col gap-1">
                                <h2 className="text-lg font-semibold" id="runtime-title">
                                    运行状态
                                </h2>
                                <p className="text-sm text-muted-foreground">执行环境与自动测试队列的即时状态。</p>
                            </div>
                            <Link className={cn(buttonVariants({ variant: "ghost", size: "sm" }))} href="/portal/runtime">
                                打开运行管理
                                <ArrowRight aria-hidden="true" data-icon="inline-end" />
                            </Link>
                        </div>
                        <ul className="flex flex-col divide-y divide-border border-y">
                            {services.map((service) => {
                                const status = serviceStatusLabel(service.status);
                                return (
                                    <li className="flex items-start justify-between gap-4 py-4" key={service.name}>
                                        <div className="flex min-w-0 items-start gap-3">
                                            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                                                {service.name === "database" ? (
                                                    <Database aria-hidden="true" />
                                                ) : service.name === "execution" ? (
                                                    <Gauge aria-hidden="true" />
                                                ) : (
                                                    <ListChecks aria-hidden="true" />
                                                )}
                                            </span>
                                            <div className="flex min-w-0 flex-col gap-1">
                                                <p className="font-medium">{SERVICE_LABELS[service.name] ?? service.name}</p>
                                                <p className="text-sm text-muted-foreground">{serviceNote(service)}</p>
                                            </div>
                                        </div>
                                        <Badge className="shrink-0" variant={status.tone}>
                                            {status.label}
                                        </Badge>
                                    </li>
                                );
                            })}
                        </ul>
                        <p className="mt-3 text-sm text-muted-foreground">
                            正在执行的自动测试：
                            <span className="font-medium text-foreground tabular-nums">{overview.activeTests}</span>
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                            并发上限在领取任务时强制生效；自动测试另有 3 个并发子上限。
                        </p>

                        {queue.length ? (
                            <div className="mt-7 flex flex-col gap-3">
                                <h3 className="text-sm font-semibold">测试队列</h3>
                                <ul className="flex flex-col divide-y divide-border border-y">
                                    {queue.map((item) => {
                                        const status = queueStatusLabel(item.status);
                                        return (
                                            <li
                                                className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                                                key={item.id}>
                                                <span className="min-w-0">
                                                    <span className="font-medium">{item.offeringName ?? "未知安排"}</span>
                                                    <span className="text-muted-foreground">
                                                        {" "}
                                                        · {formatDateTime(item.createdAt) ?? "—"}
                                                    </span>
                                                </span>
                                                <Badge variant={status.tone}>{status.label}</Badge>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        ) : null}
                    </section>

                    <section aria-labelledby="audit-title" className="min-w-0">
                        <div className="mb-4 flex items-end justify-between gap-4">
                            <div className="flex flex-col gap-1">
                                <h2 className="text-lg font-semibold" id="audit-title">
                                    审计事件
                                </h2>
                                <p className="text-sm text-muted-foreground">最近的管理员操作记录。</p>
                            </div>
                            <Link className={cn(buttonVariants({ variant: "ghost", size: "sm" }))} href="/portal/settings">
                                查看
                                <ArrowRight aria-hidden="true" data-icon="inline-end" />
                            </Link>
                        </div>
                        {events.length ? (
                            <ul className="flex flex-col divide-y divide-border border-y">
                                {events.map((event) => (
                                    <li className="flex flex-col gap-1 py-3" key={event.id}>
                                        <div className="flex items-start justify-between gap-3">
                                            <p className="min-w-0 font-mono text-xs break-all">{event.action}</p>
                                            <span className="shrink-0 text-xs text-muted-foreground">
                                                {formatDateTime(event.createdAt) ?? "—"}
                                            </span>
                                        </div>
                                        <p className="text-sm text-muted-foreground">
                                            {event.objectType}
                                            {event.objectId ? ` · ${event.objectId.slice(0, 8)}…` : ""}
                                            {event.actorName ? ` · ${event.actorName}` : ""}
                                        </p>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <Empty className="min-h-48 rounded-lg border border-dashed">
                                <EmptyHeader>
                                    <EmptyTitle>没有审计记录</EmptyTitle>
                                    <EmptyDescription>管理员操作后会自动记录在这里。</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}
                    </section>
                </div>
            ) : null}
        </div>
    );
}
