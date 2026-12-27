import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@zentrix/package-shadcn_ui/components/accordion";
import { Card, CardContent } from "@zentrix/package-shadcn_ui/components/card";
import { ChevronDown } from "lucide-react";

import { ButtonLink } from "@/components/button-link";
import { LoopSteps } from "@/components/loop-steps";
import { RoleLinks } from "@/components/role-links";
import { signupUrl } from "@/lib/entry-points";

// 首屏产品预览卡片暂时收起，恢复时一并取消注释。
// const submissions = [
//     { name: "林晓", task: "循环与列表", detail: "2 个测试未通过" },
//     { name: "张一鸣", task: "函数参数", detail: "等待评分" },
//     { name: "陈默", task: "字典练习", detail: "21:04 提交" },
// ];

const faq = [
    {
        question: "学员要自己装环境吗？",
        answer: "不用。学员在浏览器里打开 Notebook，代码在独立的环境里运行，运行结果和报错直接回到页面。换台电脑、换个系统，打开就能继续写。",
    },
    {
        question: "账号和班级怎么来？",
        answer: "注册时选身份。老师注册后先建班，生成一个注册 Key 发给学员；学员用这个 Key 注册进来。同一个账号可以同时是学员、老师和管理员。",
    },
    {
        question: "提交之后会发生什么？",
        answer: "提交进入自动测试队列，跑完可以看到每条测试的结果；需要人工判断的部分留在待批改里，由老师打分和写评语。",
    },
    {
        question: "没有现成课程，怎么开始？",
        answer: "平台自带一份示例课程，章节、检测和实训任务都有，可以直接改成自己的课；也可以从空白草稿一课一课搭。",
    },
];

export default function HomePage() {
    return (
        <>
            <section className="relative flex min-h-[calc(100svh_-_3.5rem)] items-center border-b border-border/60">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
                        <h1 className="animate-rise-in text-4xl leading-[1.15] font-semibold tracking-tight text-balance motion-reduce:animate-none sm:text-5xl lg:text-6xl">
                            让每一节编程课，
                            <br className="hidden sm:block" />
                            都有据可依。
                        </h1>
                        <p className="animate-rise-in mt-5 max-w-2xl text-base text-muted-foreground delay-75 motion-reduce:animate-none sm:text-lg">
                            备课、上课、批改和学情在同一个地方完成。学员在浏览器里写代码，提交后自动跑测试；老师看到的，是可以直接用的反馈和每个班的真实进度。
                        </p>
                        <div className="animate-rise-in mt-8 flex flex-wrap justify-center gap-3 delay-150 motion-reduce:animate-none">
                            <ButtonLink href={signupUrl} size="lg" className="h-10 px-5">
                                免费注册试用
                            </ButtonLink>
                            <ButtonLink href="/features" size="lg" variant="outline" className="h-10 px-5">
                                看看怎么上课
                            </ButtonLink>
                        </div>
                        <p className="animate-rise-in mt-4 text-xs text-muted-foreground delay-200 motion-reduce:animate-none">
                            不用准备服务器，也不用给学员装环境。现在支持 Python，后续会接入更多语言。
                        </p>
                    </div>

                    {/*
                    <div className="mx-auto mt-12 w-full max-w-4xl overflow-hidden rounded-xl border bg-card sm:mt-16">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                            <p className="text-xs font-medium text-muted-foreground">教师端 · 编程入门 · 周三晚班</p>
                            <p className="text-xs text-muted-foreground tabular-nums">还剩 12 份待批改</p>
                        </div>
                        <div className="grid md:grid-cols-[1.1fr_1fr]">
                            <div className="border-b p-5 md:border-r md:border-b-0">
                                <div className="flex items-baseline justify-between gap-4">
                                    <p className="text-sm font-medium">第 4 章 · 循环与列表</p>
                                    <span className="text-xs text-muted-foreground tabular-nums">33 / 40 完成</span>
                                </div>
                                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                                    <div className="h-full w-[82.5%] rounded-full bg-primary" />
                                </div>
                                <p className="mt-2 text-xs text-muted-foreground">截止 周五 22:00 · 实训 2 份未提交</p>

                                <ul className="mt-6 flex flex-col gap-3">
                                    {submissions.map((item) => (
                                        <li key={item.name} className="flex items-center justify-between gap-4">
                                            <span className="flex items-center gap-2 text-sm">
                                                <span className="flex size-6 items-center justify-center rounded-full bg-muted text-[11px] font-medium text-muted-foreground">
                                                    {item.name.slice(0, 1)}
                                                </span>
                                                {item.name}
                                            </span>
                                            <span className="flex items-center gap-2 text-xs text-muted-foreground">
                                                {item.task}
                                                <span className="text-border">·</span>
                                                {item.detail}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                                <p className="mt-6 text-xs text-muted-foreground">按截止时间排，先看没跑过的。</p>
                            </div>

                            <div className="bg-[#12332A] p-5 text-[#E7EFE7]">
                                <div className="flex items-center justify-between gap-4 text-[11px] text-[#9DBBAA]">
                                    <span>林晓的提交</span>
                                    <span>第 3 次</span>
                                </div>
                                <p className="mt-4 text-[11px] text-[#7EAF97]">第 2 个单元</p>
                                <pre className="mt-2 overflow-x-auto font-mono text-[12.5px] leading-6">
                                    <code>
                                        <span className="text-[#8FAF9F]"># 计算总分</span>
                                        {"\n"}
                                        <span className="text-[#A8D5C0]">def</span> total(scores):
                                        {"\n    "}
                                        <span className="text-[#A8D5C0]">return</span> sum(scores)
                                        {"\n\n"}
                                        total([90, 78, 85])
                                    </code>
                                </pre>
                                <div className="mt-4 flex items-center gap-3 border-t border-[#2C5142] pt-3">
                                    <span className="text-[11px] text-[#7EAF97]">输出</span>
                                    <span className="font-mono text-[12.5px] text-[#E7EFE7]">253</span>
                                </div>
                                <p className="mt-5 border-s-2 border-[#D9603F] ps-3 text-xs leading-5 text-[#F0C9BC]">
                                    边界情况想一下：传入空列表时应该得到 0。这里不用额外判断，但值得在注释里写清楚。
                                </p>
                            </div>
                        </div>
                    </div>
                    */}
                </div>
                <div className="absolute inset-x-0 bottom-6 flex justify-center">
                    <div className="animate-in delay-1000 duration-700 fill-mode-both fade-in slide-in-from-bottom-2 motion-reduce:animate-none">
                        <a
                            href="#loop"
                            aria-label="向下滚动"
                            className="flex size-9 animate-bounce items-center justify-center rounded-full border border-border/80 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:animate-none">
                            <ChevronDown className="size-4" />
                        </a>
                    </div>
                </div>
            </section>

            <section id="loop" className="scroll-mt-14 border-b border-border/60">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <div className="max-w-2xl">
                        <h2 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
                            一节课从头到尾，都在同一个地方。
                        </h2>
                        <p className="mt-3 text-sm text-muted-foreground">
                            课程、练习、提交和评分不再是四套互不相干的表格。上一环留下的东西，下一环可以直接用。
                        </p>
                    </div>

                    <LoopSteps />
                </div>
            </section>

            <section className="border-b border-border/60 bg-muted/30">
                <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1fr_1.1fr] lg:items-start">
                    <div>
                        <h2 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
                            学员、老师、管理员，看的是同一份数据。
                        </h2>
                        <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
                            学员、教师、组织管理员、平台运维各有入口，背后是同一份课程和进度。一个账号可以同时拥有多种身份，不用为每个角色再注册一次；老师在教师端改的东西，学员端立刻能看到。
                        </p>
                    </div>

                    <RoleLinks />
                </div>
            </section>

            <section className="border-b border-border/60">
                <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1fr_1.1fr] lg:items-start">
                    <div>
                        <h2 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
                            开始之前，老师常问的几件事。
                        </h2>
                        <p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">
                            还有别的问题，直接写信问，不用先填表。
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
            </section>

            <section>
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <div className="rounded-xl bg-primary px-6 py-12 text-center text-primary-foreground sm:px-10">
                        <h2 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
                            先开一个班，上完第一节课再决定。
                        </h2>
                        <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-primary-foreground">
                            注册后就能备课、把学员加进来、发第一个实训。不用装环境，也不用先准备服务器。
                        </p>
                        <div className="mt-7 flex flex-wrap justify-center gap-3">
                            <ButtonLink
                                href={signupUrl}
                                size="lg"
                                className="h-10 bg-primary-foreground px-5 text-primary hover:bg-primary-foreground/90">
                                免费注册试用
                            </ButtonLink>
                            <ButtonLink
                                href="/features"
                                size="lg"
                                variant="outline"
                                className="h-10 border-primary-foreground/30 bg-transparent px-5 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground">
                                看看功能
                            </ButtonLink>
                        </div>
                    </div>
                </div>
            </section>
        </>
    );
}
