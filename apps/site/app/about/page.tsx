import { Card, CardContent } from "@zentrix/ui/components/card";
import { Code2, Compass, Layers, ListOrdered } from "lucide-react";
import type { Metadata } from "next";

import { ButtonLink } from "@/components/button-link";
import { Reveal } from "@/components/reveal";
import { contactEmails, signupUrl } from "@/lib/entry-points";

const paragraphs = [
    "带一门编程课，常常要开四个窗口：课程在一个站点、代码在另一个运行器、提交躺在表格里、谁做到第几课得课后一个个问。每换一次工具，就多一次对不上的机会。",
    "ZENTRIX 把这几件事放进同一套数据：课程发布成版本，班级绑定版本，实训提交进同一个队列，评分和反馈落回学员的任务页。老师在教师端改的东西，学员端立刻能看到。",
];

const principles = [
    {
        title: "跟着课堂的顺序做",
        body: "界面按备课、上课、批改、学情组织，而不是按数据库里的表。老师第一次打开，就知道下一步该做什么。",
        Icon: ListOrdered,
    },
    {
        title: "学员不该为环境花时间",
        body: "打开浏览器就能写代码，运行在独立的环境里，报错直接回到页面。第一节课不用先教装环境。",
        Icon: Code2,
    },
    {
        title: "数据只写一遍",
        body: "课程、班级、提交和评分共用一套数据。不用在三个系统之间复制名单，也不会出现两份不一样的进度。",
        Icon: Layers,
    },
    {
        title: "不替你决定教什么",
        body: "我们不做课程市场，也不规定教学法。示例课程只是起点，改不改、怎么教，都是你的决定。",
        Icon: Compass,
    },
];

const notDoing = [
    {
        title: "不做课程市场",
        body: "不卖课，也不把学员导去别处。你带来的学员，留在你的班里。",
    },
    {
        title: "不按角色重复收费",
        body: "订阅是针对整个平台的。一个账号同时是学员、老师和管理员，也只算一次。",
    },
    {
        title: "不做长期绑定",
        body: "按月订阅，随时可以停。年付只是便宜一些，不是必须。",
    },
];

export const metadata: Metadata = {
    title: "关于",
    description: "ZENTRIX 由 NEXORA Studios 开发：把备课、上课、批改和学情放进同一个地方，给一线编程老师用。",
};

export default function AboutPage() {
    return (
        <>
            <section className="border-b border-border/60 bg-muted/30">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <h1 className="animate-rise-in max-w-3xl text-3xl font-semibold tracking-tight text-balance motion-reduce:animate-none sm:text-4xl lg:text-5xl">
                        课程、练习、批改、进度，本来就不该分在四个地方。
                    </h1>
                    <p className="animate-rise-in mt-4 max-w-2xl text-muted-foreground delay-75 motion-reduce:animate-none">
                        ZENTRIX 由 NEXORA Studios 开发。它不是又一个课程市场，而是老师每天会打开的那个页面。
                    </p>
                </div>
            </section>

            <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                <div className="grid gap-8 lg:grid-cols-[1fr_2fr]">
                    <h2 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">为什么做 ZENTRIX</h2>
                    <div className="flex max-w-2xl flex-col gap-4">
                        {paragraphs.map((paragraph) => (
                            <p key={paragraph} className="leading-7 text-muted-foreground">
                                {paragraph}
                            </p>
                        ))}
                    </div>
                </div>
            </section>

            <section className="border-y border-border/60 bg-muted/30">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">设计原则</h2>
                    <div className="mt-10 grid gap-x-12 gap-y-10 sm:grid-cols-2">
                        {principles.map(({ title, body, Icon }, index) => (
                            <Reveal key={title} delay={index * 0.06} className="border-t border-border/80 pt-5">
                                <Icon className="size-4 text-primary" />
                                <h3 className="mt-3 text-base font-medium">{title}</h3>
                                <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
                            </Reveal>
                        ))}
                    </div>
                </div>
            </section>

            <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                <div className="grid gap-8 lg:grid-cols-[1fr_2fr]">
                    <div>
                        <h2 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">我们不做的三件事</h2>
                        <p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">
                            工具应该帮你把课教完，而不是给你多加一层要维护的东西。
                        </p>
                    </div>
                    <dl className="flex max-w-2xl flex-col divide-y">
                        {notDoing.map((item) => (
                            <div key={item.title} className="py-5 first:pt-0">
                                <dt className="text-sm font-medium">{item.title}</dt>
                                <dd className="mt-1 text-sm leading-6 text-muted-foreground">{item.body}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            </section>

            <section className="border-t border-border/60">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <Card>
                        <CardContent className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <h2 className="text-2xl font-semibold tracking-tight">先上一节课，再说别的</h2>
                                <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                                    注册后有 7 天标准授权，够备完课、发一个实训、批一批提交。有问题直接写信。
                                </p>
                            </div>
                            <div className="flex flex-col gap-2 sm:min-w-48">
                                <ButtonLink href={signupUrl}>免费注册试用</ButtonLink>
                                <ButtonLink href={`mailto:${contactEmails[0]}`} variant="outline">
                                    写信给我们
                                </ButtonLink>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </section>
        </>
    );
}
