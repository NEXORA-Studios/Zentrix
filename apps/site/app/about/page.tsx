import { Alert, AlertDescription, AlertTitle } from "@zentrix/ui/components/alert";
import { Badge } from "@zentrix/ui/components/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/ui/components/card";
import { Table, TableBody, TableCell, TableRow } from "@zentrix/ui/components/table";
import { Cpu, Database, Info, LayoutDashboard, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";

import { ButtonLink } from "@/components/button-link";
import { contactEmails } from "@/lib/entry-points";

const paragraphs = [
    "培训班通常把课程站、代码运行器和表格拼在一起：课程在一个地方，练习在另一个地方，谁做了什么又记在别处。",
    "ZENTRIX 把课程、班级、实训和评分放进同一套数据模型，并且让你自己运行整套系统。学员和数据库之间，没有必须经过的第三方服务。",
];

const principles = [
    {
        title: "数据留在自己手里",
        body: "数据库、文件和执行节点都能自托管，关键路径上没有必须依赖的第三方。",
        Icon: Database,
    },
    {
        title: "执行与业务隔离",
        body: "学员代码在独立节点的一次性沙箱里运行，业务应用不接触执行环境。",
        Icon: Cpu,
    },
    {
        title: "权限落在数据库层",
        body: "RLS 决定谁能读到什么，界面只负责显示结果。",
        Icon: ShieldCheck,
    },
    {
        title: "界面跟着课堂走",
        body: "课程、班级、截止时间和反馈，按教师和学员的实际动作组织。",
        Icon: LayoutDashboard,
    },
];

const stack = [
    { label: "应用", value: "Next.js 16 App Router · React 19" },
    { label: "数据", value: "自托管 Supabase（Auth / Postgres / PostgREST / Storage）" },
    { label: "执行", value: "独立执行器 · rootless Docker · seccomp" },
    { label: "许可", value: "AGPL-3.0-only" },
    { label: "状态", value: "预览版本，未开放生产试用" },
];

export const metadata: Metadata = {
    title: "关于",
    description: "ZENTRIX 由 NEXORA Studios 开发，给培训机构一套能自己掌握的 Python 教学平台。",
};

export default function AboutPage() {
    return (
        <>
            <section className="border-b border-border/60 bg-muted/30">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <Badge variant="outline">关于</Badge>
                    <h1 className="mt-4 max-w-3xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl lg:text-5xl">
                        给培训班的教与学工具，而不是又一个课程市场。
                    </h1>
                    <p className="mt-4 max-w-2xl text-muted-foreground">
                        ZENTRIX 由 NEXORA Studios 开发。它假设课程内容是你的、学员数据是你的、运行环境也是你的。
                    </p>
                </div>
            </section>

            <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                <div className="grid gap-8 lg:grid-cols-[1fr_2fr]">
                    <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">为什么做 ZENTRIX</h2>
                    <div className="flex max-w-2xl flex-col gap-4">
                        {paragraphs.map((paragraph) => (
                            <p key={paragraph} className="text-muted-foreground">
                                {paragraph}
                            </p>
                        ))}
                    </div>
                </div>
            </section>

            <section className="border-y border-border/60 bg-muted/30">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">设计原则</h2>
                    <div className="mt-8 grid gap-4 md:grid-cols-2">
                        {principles.map(({ title, body, Icon }) => (
                            <Card key={title}>
                                <CardHeader>
                                    <div className="mb-2 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                        <Icon className="size-4" />
                                    </div>
                                    <CardTitle>{title}</CardTitle>
                                    <CardDescription>{body}</CardDescription>
                                </CardHeader>
                            </Card>
                        ))}
                    </div>
                </div>
            </section>

            <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                <div className="grid gap-8 lg:grid-cols-[1fr_2fr]">
                    <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">技术构成</h2>
                    <Card>
                        <CardContent>
                            <Table>
                                <TableBody>
                                    {stack.map((row) => (
                                        <TableRow key={row.label}>
                                            <TableCell className="w-32 font-medium whitespace-normal">{row.label}</TableCell>
                                            <TableCell className="whitespace-normal text-muted-foreground">
                                                {row.value}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </div>
            </section>

            <section className="border-t border-border/60 bg-muted/30">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <Alert>
                        <Info />
                        <AlertTitle>现在到哪一步</AlertTitle>
                        <AlertDescription>
                            <p>
                                三端业务、Auth、RLS、Storage 与执行队列已实现；隐藏 pytest
                                用例暂停，因为无法在同一容器内对学员代码保密；逃逸测试与容量验收尚未完成。
                            </p>
                            <p className="font-medium text-foreground">安全与容量门槛通过之前，不会对外招生。</p>
                        </AlertDescription>
                    </Alert>
                </div>
            </section>

            <section className="border-t border-border/60">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <Card>
                        <CardContent className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <h2 className="text-2xl font-semibold tracking-tight">聊聊</h2>
                                <p className="mt-2 max-w-xl text-sm text-muted-foreground">
                                    部署、许可或试用相关问题，发邮件即可。
                                </p>
                            </div>
                            <div className="flex flex-col gap-2">
                                {contactEmails.map((email) => (
                                    <ButtonLink key={email} href={`mailto:${email}`} variant="outline">
                                        {email}
                                    </ButtonLink>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </section>
        </>
    );
}
