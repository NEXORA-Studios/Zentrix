import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@zentrix/ui/components/accordion";
import { Badge } from "@zentrix/ui/components/badge";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@zentrix/ui/components/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@zentrix/ui/components/table";
import { Check } from "lucide-react";
import type { Metadata } from "next";

import { ButtonLink } from "@/components/button-link";
import { contactEmails } from "@/lib/entry-points";

const freePoints = [
    "完整三端应用与执行器",
    "可修改、可 fork",
    "对外提供网络服务时，按第 13 条提供修改后的源码",
    "不包含商标授权",
];

const commercialPoints = ["闭源对外提供网络服务", "只分发二进制", "与闭源模块组合", "支持、SLA 与赔偿条款", "不包含商标授权"];

const comparisonRows = [
    { task: "自己部署自己用，不对外", agpl: "可以", commercial: "可以" },
    { task: "读代码、改代码、fork", agpl: "可以", commercial: "可以" },
    { task: "修改后对外提供网络服务", agpl: "必须提供修改后的源码", commercial: "可以闭源" },
    { task: "分发二进制", agpl: "必须同时提供源码", commercial: "只发二进制" },
    { task: "与闭源模块组合成产品", agpl: "整个组合作品受 AGPL 约束", commercial: "可以闭源" },
    { task: "支持、SLA、赔偿条款", agpl: "无", commercial: "按合同" },
    { task: "使用 ZENTRIX 名称或商标", agpl: "不授予", commercial: "不授予" },
];

const faq = [
    {
        question: "学校或培训机构免费用吗？",
        answer: "自己部署给自己学员用，免费。改了代码并对外提供访问时，按 AGPL 第 13 条向用户提供修改后的源码；不想公开就买商业许可。",
    },
    {
        question: "公司内网做员工培训要买吗？",
        answer: "不要。没有对外网络服务、没有分发，就不触发 AGPL 义务。",
    },
    {
        question: "拿它做收费的在线教学平台呢？",
        answer: "两种选择：公开你对本项目的修改，或者购买商业许可。",
    },
    {
        question: "修改可以留在私有仓库吗？",
        answer: "可以，只要不对外提供服务或分发。一旦对外，就需要商业许可或履行第 13 条。",
    },
    {
        question: "改名、换皮肤算修改吗？",
        answer: "算，仍然受 AGPL 约束。",
    },
];

export const metadata: Metadata = {
    title: "许可",
    description: "ZENTRIX 以 AGPL-3.0-only 发布。自己部署免费，闭源商用可另购商业许可。",
};

export default function PricingPage() {
    return (
        <>
            <section className="border-b border-border/60 bg-muted/30">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <Badge variant="outline">许可</Badge>
                    <h1 className="mt-4 max-w-3xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl lg:text-5xl">
                        自己部署免费，闭源商用另议。
                    </h1>
                    <p className="mt-4 max-w-2xl text-muted-foreground">
                        ZENTRIX 以 AGPL-3.0-only 发布。自己用、改、fork
                        都不用付费；需要闭源对外提供服务、只发二进制或商业支持时，再谈商业许可。
                    </p>
                </div>
            </section>

            <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle>AGPL 自托管</CardTitle>
                            <CardDescription>课堂、机构内训、公司内网、个人学习与研究。</CardDescription>
                            <CardAction>
                                <Badge variant="secondary">免费</Badge>
                            </CardAction>
                        </CardHeader>
                        <CardContent>
                            <ul className="flex flex-col gap-2">
                                {freePoints.map((point) => (
                                    <li key={point} className="flex items-start gap-2 text-sm">
                                        <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                                        {point}
                                    </li>
                                ))}
                            </ul>
                        </CardContent>
                        <CardFooter>
                            <ButtonLink href="/features" variant="outline" className="w-full">
                                查看功能
                            </ButtonLink>
                        </CardFooter>
                    </Card>

                    <Card className="ring-primary">
                        <CardHeader>
                            <CardTitle>商业许可</CardTitle>
                            <CardDescription>需要闭源、只发二进制、与闭源模块组合，或需要支持与 SLA 时。</CardDescription>
                            <CardAction>
                                <Badge>按个案协商</Badge>
                            </CardAction>
                        </CardHeader>
                        <CardContent>
                            <ul className="flex flex-col gap-2">
                                {commercialPoints.map((point) => (
                                    <li key={point} className="flex items-start gap-2 text-sm">
                                        <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                                        {point}
                                    </li>
                                ))}
                            </ul>
                        </CardContent>
                        <CardFooter>
                            <ButtonLink
                                href={`mailto:${contactEmails[0]}?subject=ZENTRIX%20commercial%20licence`}
                                className="w-full">
                                联系我们
                            </ButtonLink>
                        </CardFooter>
                    </Card>
                </div>
            </section>

            <section className="border-y border-border/60 bg-muted/30">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">两种许可的边界</h2>
                    <Card className="mt-6">
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>你想做的事</TableHead>
                                        <TableHead>AGPL-3.0-only</TableHead>
                                        <TableHead>商业许可</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {comparisonRows.map((row) => (
                                        <TableRow key={row.task}>
                                            <TableCell className="font-medium whitespace-normal">{row.task}</TableCell>
                                            <TableCell className="whitespace-normal text-muted-foreground">
                                                {row.agpl}
                                            </TableCell>
                                            <TableCell className="whitespace-normal text-muted-foreground">
                                                {row.commercial}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </div>
            </section>

            <section className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6 sm:py-20">
                <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">常见问题</h2>
                <Card className="mt-6">
                    <CardContent>
                        <Accordion>
                            {faq.map((item) => (
                                <AccordionItem key={item.question} value={item.question}>
                                    <AccordionTrigger>{item.question}</AccordionTrigger>
                                    <AccordionContent className="text-muted-foreground">{item.answer}</AccordionContent>
                                </AccordionItem>
                            ))}
                        </Accordion>
                    </CardContent>
                </Card>
            </section>

            <section className="border-t border-border/60">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <Card>
                        <CardContent className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <h2 className="text-2xl font-semibold tracking-tight">商业许可与支持</h2>
                                <p className="mt-2 max-w-xl text-sm text-muted-foreground">
                                    商业许可按个案协商，条款不公开。部署、试用与许可问题都可以直接发邮件。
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
