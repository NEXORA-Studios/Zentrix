import { AlertCircle, Clock3, UsersRound } from "lucide-react";

import type { StudentClassList } from "@zentrix/package-api_client/types";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/package-shadcn_ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";

function classStatus(status: string) {
    if (status === "completed") return { label: "已结班", variant: "secondary" as const };
    if (status === "disabled") return { label: "当前不可用", variant: "outline" as const };
    return { label: "进行中", variant: "default" as const };
}

function assignedDate(value: string) {
    try {
        return new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "long", day: "numeric" }).format(new Date(value));
    } catch {
        return "已加入";
    }
}

export function StudentClasses({ classes, error }: { classes: StudentClassList["classes"]; error?: string }) {
    const activeCount = classes.filter((item) => item.status === "active").length;
    const completedCount = classes.filter((item) => item.status === "completed").length;

    return (
        <section
            aria-labelledby="classes-title"
            className="flex w-full flex-col gap-8 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_28rem] xl:items-center xl:gap-8">
                <header className="flex min-w-0 flex-col gap-2">
                    <p className="flex items-center gap-2 text-sm font-medium text-primary">
                        <UsersRound aria-hidden="true" />
                        班级安排
                    </p>
                    <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl" id="classes-title">
                        我的班级
                    </h1>
                    <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                        查看所属班级、所在时区和当前学习安排。
                    </p>
                </header>

                {!error && classes.length ? (
                    <div
                        aria-label="班级统计"
                        className="grid w-full grid-cols-2 divide-x rounded-xl border bg-card sm:max-w-md xl:justify-self-end">
                        <div className="flex items-center gap-3 px-4 py-3 sm:px-5">
                            <UsersRound aria-hidden="true" className="text-primary" />
                            <div className="flex flex-col gap-0.5">
                                <span className="text-xl font-semibold tabular-nums">{activeCount}</span>
                                <span className="text-xs text-muted-foreground">进行中的班级</span>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 px-4 py-3 sm:px-5">
                            <Clock3 aria-hidden="true" className="text-muted-foreground" />
                            <div className="flex flex-col gap-0.5">
                                <span className="text-xl font-semibold tabular-nums">{completedCount}</span>
                                <span className="text-xs text-muted-foreground">已结班级</span>
                            </div>
                        </div>
                    </div>
                ) : null}
            </div>

            {error ? (
                <ToastAlert role="alert" variant="destructive">
                    <AlertCircle aria-hidden="true" />
                    <AlertTitle>班级信息暂时无法读取</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </ToastAlert>
            ) : classes.length ? (
                <ul className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
                    {classes.map((item) => {
                        const status = classStatus(item.status);
                        return (
                            <li key={`${item.id}-${item.assignedAt}`}>
                                <Card className="h-full gap-4">
                                    <CardHeader>
                                        <div className="flex items-start justify-between gap-4">
                                            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                                                <UsersRound aria-hidden="true" />
                                            </span>
                                            <Badge variant={status.variant}>{status.label}</Badge>
                                        </div>
                                        <CardTitle className="pt-1 text-lg">{item.name}</CardTitle>
                                        <CardDescription>加入于 {assignedDate(item.assignedAt)}</CardDescription>
                                    </CardHeader>
                                    <CardContent className="mt-auto flex items-center gap-2 border-t pt-4 text-sm text-muted-foreground">
                                        <Clock3 aria-hidden="true" />
                                        班级时区：<span className="font-medium text-foreground">{item.timezone}</span>
                                    </CardContent>
                                </Card>
                            </li>
                        );
                    })}
                </ul>
            ) : (
                <Empty className="min-h-64 rounded-xl border border-dashed">
                    <EmptyHeader>
                        <span className="mb-2 grid size-11 place-items-center rounded-lg bg-muted text-muted-foreground">
                            <UsersRound aria-hidden="true" />
                        </span>
                        <EmptyTitle>还没有加入班级</EmptyTitle>
                        <EmptyDescription>管理员完成班级分配后，班级信息会显示在这里。</EmptyDescription>
                    </EmptyHeader>
                </Empty>
            )}
        </section>
    );
}
