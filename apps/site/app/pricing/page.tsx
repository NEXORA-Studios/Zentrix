import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@zentrix/ui/components/accordion";
import { Card, CardContent } from "@zentrix/ui/components/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@zentrix/ui/components/table";
import type { Metadata } from "next";

import { ButtonLink } from "@/components/button-link";
import { PricingPlans } from "@/components/pricing-plans";
import { Reveal } from "@/components/reveal";
import { contactEmails } from "@/lib/entry-points";

const tracks = [
    { label: "账号数", individual: "标准 8 个 / 专业 16 个", organization: "按人数" },
    { label: "适合谁", individual: "一个人带小班", organization: "学校、机构、教研组" },
    { label: "怎么付费", individual: "自助按月或按年", organization: "按账号数报价" },
    { label: "账号管理", individual: "自己管自己的班", organization: "管理员统一管" },
    { label: "管理端", individual: "专业授权包含", organization: "组织专业包含" },
];

const faq = [
    {
        question: "试用结束之后会怎样？",
        answer: "注册后先获得 7 天标准授权，最多 1 位老师带 7 名学员，功能和付费后的标准授权一样。到期不会自动扣费，也不需要先填支付方式。",
    },
    {
        question: "一个账号能同时有几种身份？",
        answer: "学员、教师、管理员可以同时拥有，随时切换，但只算一个账号。订阅是针对整个平台的，不按角色重复收费。",
    },
    {
        question: "学员怎么进班？",
        answer: "老师生成一个注册 Key 发给学员。学员用这个 Key 注册时选择学生身份，进来就能看到自己班的课程和任务。",
    },
    {
        question: "组织订阅怎么算钱？",
        answer: "按账号数报价：老师、管理员、学员都各算一个账号。账号越多，人均越低；统一付费、统一开票，具体价格按人数和使用期限核算。",
    },
    {
        question: "可以随时取消吗？",
        answer: "个人订阅可以。按月付随时可以停，已经付过的周期继续用到结束；年付到期不自动续，续不续由你决定。",
    },
];

export const metadata: Metadata = {
    title: "价格",
    description: "订阅是针对整个平台的。个人月度 ¥49/月起，年度订阅按 10 个月收；组织订阅按账号数报价。注册即得 7 天试用。",
};

export default function PricingPage() {
    return (
        <>
            <section className="border-b border-border/60 bg-muted/30">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <h1 className="animate-rise-in max-w-3xl text-3xl font-semibold tracking-tight text-balance motion-reduce:animate-none sm:text-4xl lg:text-5xl">
                        先用 7 天，再决定要不要订阅。
                    </h1>
                    <p className="animate-rise-in mt-4 max-w-2xl text-muted-foreground delay-75 motion-reduce:animate-none">
                        订阅买的是整个平台，不按角色算：一个账号可以同时是学员、老师和管理员。选一种订阅方式，下面的价格和内容会跟着变。
                    </p>
                </div>
            </section>

            <section className="border-b border-border/60">
                <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-16 lg:max-w-none lg:px-0">
                    <Reveal>
                        <PricingPlans />
                    </Reveal>
                </div>
            </section>

            <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                <div className="grid gap-8 lg:grid-cols-[1fr_2fr] lg:items-start">
                    <div>
                        <h2 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">两种授权的区别</h2>
                        <p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">
                            功能没有删减，区别在账号数量和谁来付费、谁来管账号。
                        </p>
                    </div>
                    <Card>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-28"> </TableHead>
                                        <TableHead>个人授权</TableHead>
                                        <TableHead>组织授权</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {tracks.map((row) => (
                                        <TableRow key={row.label}>
                                            <TableCell className="font-medium whitespace-normal">{row.label}</TableCell>
                                            <TableCell className="whitespace-normal text-muted-foreground">
                                                {row.individual}
                                            </TableCell>
                                            <TableCell className="whitespace-normal text-muted-foreground">
                                                {row.organization}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </div>
            </section>

            <section className="border-y border-border/60 bg-muted/30">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <div className="grid gap-8 lg:grid-cols-[1fr_2fr] lg:items-start">
                        <div>
                            <h2 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">常见问题</h2>
                            <p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">
                                没写到的，发邮件问，不用先填表。
                            </p>
                        </div>
                        <Card>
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
                    </div>
                </div>
            </section>

            <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                <Card>
                    <CardContent className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <h2 className="text-2xl font-semibold tracking-tight">发票、授权与账单</h2>
                            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                                这些不走自助流程，直接发邮件说明需求即可。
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
            </section>
        </>
    );
}
