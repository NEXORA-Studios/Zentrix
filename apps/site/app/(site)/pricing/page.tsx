import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@zentrix/package-shadcn_ui/components/accordion";
import { Card, CardContent } from "@zentrix/package-shadcn_ui/components/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@zentrix/package-shadcn_ui/components/table";
import type { Metadata } from "next";

import { ButtonLink } from "@/components/button-link";
import { PricingPlans } from "@/components/pricing-plans";
import { Reveal } from "@/components/reveal";
import { contactEmails } from "@/lib/entry-points";
import { PRO_SEAT_LIMIT, STANDARD_MONTHLY_CNY, STANDARD_SEAT_LIMIT, TRIAL_DAYS, TRIAL_STUDENT_SEATS, TRIAL_TEACHER_SEATS } from "@/lib/plans";

const tracks = [
    {
        label: "账号数",
        individual: `标准 ${STANDARD_SEAT_LIMIT} 个 / 专业 ${PRO_SEAT_LIMIT} 个`,
        organization: "按合同约定",
    },
    { label: "适合谁", individual: "一个人带小班", organization: "学校、机构、教研组" },
    { label: "怎么付费", individual: "教师下单，平台确认收款后开通", organization: "按账号数报价，签约后由平台开通" },
    { label: "账号与席位", individual: "教师为授课班级生成注册 Key", organization: "组织管理员查成员，平台协助调整成员与角色" },
    { label: "订阅服务", individual: "教师可查授权、下单续期", organization: "组织管理员可申请增购席位和开票" },
];

const faq = [
    {
        question: "试用结束之后会怎样？",
        answer: `激活教师角色后可试用 ${TRIAL_DAYS} 天，最多 ${TRIAL_TEACHER_SEATS} 位老师带 ${TRIAL_STUDENT_SEATS} 名学员。试用期间代码运行有次数和时长限制。到期不会自动扣费，继续使用可在教师端下单。`,
    },
    {
        question: "一个账号能同时有几种身份？",
        answer: "一个账号可以有多个已授权的角色，在同一组织内只计一席。购买专业授权不会自动获得组织管理员或平台运维权限。",
    },
    {
        question: "学员怎么进班？",
        answer: "老师为授课班级生成注册 Key。学员凭 Key 注册并登录，激活学员角色时通过 Key 和席位校验后入班。",
    },
    {
        question: "组织订阅怎么算钱？",
        answer: "按账号数和使用期限报价，席位上限以合同为准。组织统一付费，组织管理员可在工作台提交开票申请，由平台人工处理。",
    },
    {
        question: "可以随时取消吗？",
        answer: "个人订阅可以。按月付随时可以停，已经付过的周期继续用到结束；年付到期不自动续，续不续由你决定。",
    },
];

export const metadata: Metadata = {
    title: "价格",
    description: `个人月度 ¥${STANDARD_MONTHLY_CNY}/月起，年度订阅按 10 个月收；组织订阅按账号数报价。激活教师角色后可试用 ${TRIAL_DAYS} 天。`,
};

export default function PricingPage() {
    return (
        <>
            <section className="border-b border-border/60 bg-muted/30">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <h1 className="animate-rise-in max-w-3xl text-3xl font-semibold tracking-tight text-balance motion-reduce:animate-none sm:text-4xl lg:text-5xl">
                        先用 {TRIAL_DAYS} 天，再决定要不要订阅。
                    </h1>
                    <p className="animate-rise-in mt-4 max-w-2xl text-muted-foreground delay-75 motion-reduce:animate-none">
                        个人订阅按月或按年付费，组织订阅按账号数报价。同一订阅内，一个账号兼任多个角色也只计一席。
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
                            个人标准和专业的区别是账号上限。组织订阅按合同计席，两档均提供组织工作台。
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
                                组织管理员可在组织工作台申请开票。个人开票、合同和账单问题请发邮件联系平台。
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
