import { Badge } from "@zentrix/ui/components/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/ui/components/card";
import { Table, TableBody, TableCell, TableRow } from "@zentrix/ui/components/table";
import { BookOpen, Check, ClipboardCheck, Code2, GraduationCap, ShieldCheck, Terminal, Users } from "lucide-react";
import type { Metadata } from "next";

import { ButtonLink } from "@/components/button-link";
import { entryPoints } from "@/lib/entry-points";

const groups = [
    {
        title: "课程与版本",
        body: "课程先以草稿编辑，确认后发布为版本。班级绑定的是版本，改课不会悄悄影响正在上课的班级。",
        points: ["章节与课时排序", "必修与选修", "开放条件", "版本说明保留换行"],
        Icon: BookOpen,
    },
    {
        title: "章节检测",
        body: "每个课时后可以放检测题，提交记录跟着学员和课时走。",
        points: ["随课时开放", "提交即记录", "教师端可见完成情况", "历史提交可回看"],
        Icon: ClipboardCheck,
    },
    {
        title: "Notebook 实训",
        body: "Markdown 说明和 Python 代码单元写在同一个文档里。保存带 revision 乐观锁，避免两个人互相覆盖。",
        points: ["一次性运行", "自动测试提交", "单元级输出回传", "revision 乐观锁"],
        Icon: Code2,
    },
    {
        title: "评分与反馈",
        body: "教师评分和反馈直接落在提交上，学员在任务页看到最近三条反馈。",
        points: ["评分", "文字反馈", "反馈只对本人可见", "进度汇总"],
        Icon: GraduationCap,
    },
    {
        title: "班级与进度",
        body: "班级决定谁在什么时候看到哪门课。",
        points: ["班级课程安排", "截止时间", "班级时区", "完成率"],
        Icon: Users,
    },
    {
        title: "账号与权限",
        body: "账号由管理员创建，角色决定能进哪个端；权限判断落在数据库的 RLS 上，而不是只在界面上藏按钮。",
        points: ["学员、教师、管理员", "首次登录强制改密", "会话自动刷新", "RLS 决定读写范围"],
        Icon: ShieldCheck,
    },
    {
        title: "执行与审计",
        body: "执行节点独立部署，只经 service-role RPC 领取任务并回传结构化结果。",
        points: ["一次性运行队列", "自动测试队列", "节点安全验证", "审计记录"],
        Icon: Terminal,
    },
];

const stateLabels = {
    done: "已实现",
    paused: "暂停",
    pending: "未完成",
} as const;

type StatusState = keyof typeof stateLabels;

const statusRows: { label: string; state: StatusState; value: string }[] = [
    { label: "三端业务、Auth、RLS、Storage", state: "done", value: "本地与 staging 通过" },
    { label: "自动测试与一次性运行", state: "done", value: "8 人并发，上限 4" },
    { label: "隐藏 pytest 用例", state: "paused", value: "无法在同一容器内对学员代码保密" },
    { label: "恶意代码逃逸测试", state: "pending", value: "尚未开始" },
    { label: "生产试用", state: "pending", value: "安全与容量门槛通过前不开放" },
];

function stateVariant(state: StatusState): "default" | "secondary" | "outline" {
    if (state === "done") return "default";
    if (state === "paused") return "secondary";
    return "outline";
}

export const metadata: Metadata = {
    title: "功能",
    description: "课程、检测、Notebook 实训、评分、班级与治理，ZENTRIX 的每个部分具体做什么。",
};

export default function FeaturesPage() {
    return (
        <>
            <section className="border-b border-border/60 bg-muted/30">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <Badge variant="outline">功能</Badge>
                    <h1 className="mt-4 max-w-3xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl lg:text-5xl">
                        一套课程，从内容到执行。
                    </h1>
                    <p className="mt-4 max-w-2xl text-muted-foreground">
                        ZENTRIX 把课程的编写、安排、练习、批改和治理放在同一套数据上。下面是每个部分具体做什么。
                    </p>
                </div>
            </section>

            <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {groups.map(({ title, body, points, Icon }) => (
                        <Card key={title}>
                            <CardHeader>
                                <div className="mb-2 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                    <Icon className="size-4" />
                                </div>
                                <CardTitle>{title}</CardTitle>
                                <CardDescription>{body}</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <ul className="flex flex-col gap-2">
                                    {points.map((point) => (
                                        <li key={point} className="flex items-start gap-2 text-sm">
                                            <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                                            {point}
                                        </li>
                                    ))}
                                </ul>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </section>

            <section className="border-t border-border/60 bg-muted/30">
                <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1fr_2fr]">
                    <div>
                        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">当前状态</h2>
                        <p className="mt-3 max-w-sm text-sm text-muted-foreground">未通过安全与容量门槛前，不会对外招生。</p>
                    </div>
                    <Card>
                        <CardContent>
                            <Table>
                                <TableBody>
                                    {statusRows.map((row) => (
                                        <TableRow key={row.label}>
                                            <TableCell className="font-medium whitespace-normal">{row.label}</TableCell>
                                            <TableCell>
                                                <Badge variant={stateVariant(row.state)}>{stateLabels[row.state]}</Badge>
                                            </TableCell>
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

            <section className="border-t border-border/60">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <Card>
                        <CardContent className="flex flex-col items-center gap-4 p-8 text-center sm:p-12">
                            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">从学员端走一遍。</h2>
                            <p className="max-w-xl text-sm text-muted-foreground">
                                三个入口都是真实应用；现在进入，看到的是预览版本。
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
