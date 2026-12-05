import { Badge } from "@zentrix/ui/components/badge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@zentrix/ui/components/card";
import { Separator } from "@zentrix/ui/components/separator";
import { ArrowRight, ArrowUpRight, GraduationCap, Presentation, ShieldCheck } from "lucide-react";

import { ButtonLink } from "@/components/button-link";
import { entryPoints } from "@/lib/entry-points";

const spec = [
    { label: "运行时", value: "Next.js 16 · App Router" },
    { label: "数据", value: "自托管 Supabase（Auth / Postgres / Storage）" },
    { label: "执行", value: "独立执行器 · rootless Docker · seccomp" },
    { label: "许可", value: "AGPL-3.0-only" },
];

const flowSteps = [
    {
        title: "建课",
        body: "课程以草稿编辑，发布成版本；章节、课时、检测与实训任务一起编排。",
    },
    {
        title: "排班",
        body: "把某个课程版本安排给班级，设置开放时间与截止时间，按班级时区显示。",
    },
    {
        title: "实训",
        body: "学员在 Notebook 里写 Markdown 与 Python，一次性运行在沙箱中执行并返回输出。",
    },
    {
        title: "批改",
        body: "提交进入自动测试队列；教师评分与反馈写回，进度汇总到班级视图。",
    },
    {
        title: "治理",
        body: "账号、班级、课程审核、执行节点状态与审计记录集中在一个管理端。",
    },
];

const entries = [
    {
        name: "学员端",
        description: "上课、完成章节检测、在 Notebook 里写 Python、查看教师反馈。",
        href: entryPoints.student,
        Icon: GraduationCap,
    },
    {
        name: "教师端",
        description: "建课与版本、安排班级、批改实训、审核课程内容。",
        href: entryPoints.teacher,
        Icon: Presentation,
    },
    {
        name: "管理端",
        description: "管理账号与班级、审核课程、查看执行节点与审计记录。",
        href: entryPoints.moderator,
        Icon: ShieldCheck,
    },
];

export default function HomePage() {
    return (
        <>
            <section className="border-b border-border/60">
                <div className="mx-auto flex w-full max-w-6xl flex-col items-center px-4 py-20 text-center sm:px-6 sm:py-28">
                    <Badge variant="secondary">自托管 · AGPL-3.0-only · 独立沙箱执行</Badge>
                    <h1 className="mt-6 max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl">
                        把 Python 课，装进你自己的服务器。
                    </h1>
                    <p className="mt-5 max-w-2xl text-base text-muted-foreground sm:text-lg">
                        ZENTRIX 是面向培训班的 Python 教学平台：图文课程、章节检测、Notebook
                        实训、教师评分与平台治理。三端应用和数据库都由你部署，学员代码在独立沙箱里运行。
                    </p>
                    <div className="mt-8 flex flex-wrap justify-center gap-3">
                        <ButtonLink href={entryPoints.student} size="lg" className="h-10 px-5">
                            进入学员端
                            <ArrowRight data-icon="inline-end" />
                        </ButtonLink>
                        <ButtonLink href="/features" size="lg" variant="outline" className="h-10 px-5">
                            查看功能
                        </ButtonLink>
                    </div>
                </div>
            </section>

            <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                <div className="flex flex-col gap-2">
                    <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">三个入口，一套课程数据。</h2>
                    <p className="max-w-2xl text-sm text-muted-foreground">
                        学员、教师、管理员看到的是同一份课程与进度，只是权限不同。
                    </p>
                </div>
                <div className="mt-8 grid gap-4 md:grid-cols-3">
                    {entries.map(({ name, description, href, Icon }) => (
                        <Card key={href} className="flex flex-col">
                            <CardHeader>
                                <div className="mb-2 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                    <Icon className="size-4" />
                                </div>
                                <CardTitle>{name}</CardTitle>
                                <CardDescription>{description}</CardDescription>
                            </CardHeader>
                            <CardFooter className="mt-auto">
                                <ButtonLink href={href} variant="outline" className="w-full">
                                    进入
                                    <ArrowUpRight data-icon="inline-end" />
                                </ButtonLink>
                            </CardFooter>
                        </Card>
                    ))}
                </div>
            </section>

            <section className="border-y border-border/60 bg-muted/30">
                <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-2">
                    <div>
                        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">从建课到治理，一条线走完。</h2>
                        <p className="mt-3 max-w-md text-sm text-muted-foreground">
                            课程内容、班级安排、实训提交和评分记录互相对得上，不用在几个系统之间搬数据。
                        </p>
                    </div>
                    <Card>
                        <CardContent className="py-2">
                            {flowSteps.map((step, index) => (
                                <div key={step.title}>
                                    {index > 0 ? <Separator /> : null}
                                    <div className="flex gap-4 py-4">
                                        <Badge variant="outline" className="h-6 w-8 shrink-0 justify-center font-mono">
                                            {String(index + 1).padStart(2, "0")}
                                        </Badge>
                                        <div>
                                            <h3 className="text-sm font-medium">{step.title}</h3>
                                            <p className="mt-1 text-sm text-muted-foreground">{step.body}</p>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                </div>
            </section>

            <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                <Card className="bg-primary text-primary-foreground">
                    <CardContent className="grid gap-8 p-6 sm:p-8 lg:grid-cols-2">
                        <div>
                            <h2 className="text-2xl font-semibold tracking-tight">整套系统，跑在你自己的基础设施上。</h2>
                            <p className="mt-3 max-w-md text-sm text-primary-foreground/80">
                                浏览器不直连数据库。所有读写经 Server Action 进入 API 层，再由 RLS 和 RPC 决定谁能看到什么；只有
                                API 层持有 service-role。
                            </p>
                        </div>
                        <dl className="flex flex-col gap-3">
                            {spec.map((item) => (
                                <div
                                    key={item.label}
                                    className="flex flex-col gap-1 border-b border-primary-foreground/20 pb-3 last:border-0 last:pb-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
                                    <dt className="text-xs text-primary-foreground/70">{item.label}</dt>
                                    <dd className="font-mono text-xs">{item.value}</dd>
                                </div>
                            ))}
                        </dl>
                    </CardContent>
                </Card>
            </section>

            <section className="border-t border-border/60">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <Card>
                        <CardContent className="flex flex-col items-center gap-4 p-8 text-center sm:p-12">
                            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">先看看它怎么上课。</h2>
                            <p className="max-w-xl text-sm text-muted-foreground">
                                学员端、教师端、管理端都在预览中；也可以先读许可条款，确认它适合你的机构。
                            </p>
                            <div className="mt-2 flex flex-wrap justify-center gap-3">
                                <ButtonLink href={entryPoints.student}>进入学员端</ButtonLink>
                                <ButtonLink href="/pricing" variant="outline">
                                    查看许可
                                </ButtonLink>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </section>
        </>
    );
}
