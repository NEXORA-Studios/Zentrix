import { Card, CardContent } from "@zentrix/ui/components/card";
import { Check } from "lucide-react";
import type { Metadata } from "next";

import { ButtonLink } from "@/components/button-link";
import { Reveal } from "@/components/reveal";
import { signupUrl } from "@/lib/entry-points";

const stages = [
    {
        title: "备课",
        lead: "课程先存成草稿，确认后发布成版本。班级绑定的是版本，之后改课不会悄悄影响正在上课的班。",
        teacher: "老师：把课排好，发一版。",
        points: [
            "章节与课时可以排序，标必修或选修",
            "每个课时后面都能挂章节检测题",
            "课时和实训任务都可以设置开放条件",
            "版本说明保留换行，改动有记录",
            "实训任务带说明文字和示例代码",
        ],
    },
    {
        title: "上课",
        lead: "学员在浏览器里打开 Notebook，说明文字和代码写在同一个文档里，点一下就在独立的环境里运行。",
        teacher: "老师：课上不用管环境，只看谁卡住。",
        points: [
            "Markdown 单元和代码单元混排",
            "一次性运行，输出按单元回传",
            "两个人同时改，也不会互相覆盖",
            "课程和任务按开放时间与截止时间出现",
            "换电脑、换系统，打开就能继续写",
        ],
    },
    {
        title: "批改",
        lead: "提交先跑一遍自动测试，再进待批改列表。分数和评语写在提交上，学员在任务页就能看到。",
        teacher: "老师：先看跑不过的，剩下的很快过。",
        points: [
            "提交进入自动测试队列，按测试点逐条回结果",
            "教师打分并写文字反馈",
            "学员看到最近三条反馈",
            "反馈只对本人可见",
            "历史提交可以回看",
        ],
    },
    {
        title: "学情",
        lead: "班级完成率、截止时间和每个人做到第几课，都在同一个视图里。下节课讲什么，不用凭印象。",
        teacher: "老师：谁卡住了，一屏能看出来。",
        points: [
            "班级完成率与截止时间",
            "每个学员的课程进度",
            "时间按班级时区显示",
            "检测与提交记录跟着学员走",
            "进度汇总回到班级视图",
        ],
    },
];

const surroundings = [
    {
        title: "班级",
        body: "班级决定谁在什么时候看到哪门课。绑定课程版本，设置开放与截止时间，学员加入后就能看到自己的任务。",
    },
    {
        title: "账号",
        body: "老师生成一个注册 Key，学员用它自己注册进来。角色是权限而不是账号类型：一个人可以同时是学员、老师和管理员。",
    },
    {
        title: "权限",
        body: "学员只能看到自己班的内容，老师只批改自己班的提交，管理员管账号、班级、课程审核与审计记录。",
    },
];

export const metadata: Metadata = {
    title: "功能",
    description: "备课、上课、批改、学情：ZENTRIX 里每一段具体做什么，以及老师在每一步实际会用到什么。",
};

export default function FeaturesPage() {
    return (
        <>
            <section className="border-b border-border/60 bg-muted/30">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <h1 className="animate-rise-in max-w-3xl text-3xl font-semibold tracking-tight text-balance motion-reduce:animate-none sm:text-4xl lg:text-5xl">
                        老师的四件事，在这一个页面里做完。
                    </h1>
                    <p className="animate-rise-in mt-4 max-w-2xl text-muted-foreground delay-75 motion-reduce:animate-none">
                        下面按一节课的顺序排列。每一段都对应产品里已经能用的功能，不是排期里的占位。现在支持
                        Python，语言范围会继续扩大。
                    </p>
                </div>
            </section>

            <section className="mx-auto w-full max-w-6xl px-4 sm:px-6">
                {stages.map((stage, index) => (
                    <Reveal
                        key={stage.title}
                        className="grid gap-8 border-b border-border/60 py-12 first:pt-16 last:border-b-0 last:pb-16 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
                        <div>
                            <p className="text-xs text-muted-foreground tabular-nums">{String(index + 1).padStart(2, "0")}</p>
                            <h2 className="mt-2 text-2xl font-semibold tracking-tight">{stage.title}</h2>
                            <p className="mt-3 text-sm leading-6 text-muted-foreground">{stage.lead}</p>
                            <p className="mt-5 border-s-2 border-primary ps-3 text-sm">{stage.teacher}</p>
                        </div>
                        <ul className="grid content-start gap-x-8 gap-y-3 sm:grid-cols-2 lg:pt-1">
                            {stage.points.map((point) => (
                                <li key={point} className="flex items-start gap-2 text-sm leading-6">
                                    <Check className="mt-1 size-4 shrink-0 text-primary" />
                                    {point}
                                </li>
                            ))}
                        </ul>
                    </Reveal>
                ))}
            </section>

            <section className="border-y border-border/60 bg-muted/30">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <div className="max-w-2xl">
                        <h2 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
                            课程之外，班和账号也一起管。
                        </h2>
                        <p className="mt-3 text-sm leading-6 text-muted-foreground">
                            不用再拿一张表格记谁在哪个班、做到第几课。这些东西和课程本身存在同一处。
                        </p>
                    </div>

                    <div className="mt-10 grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-3">
                        {surroundings.map((item) => (
                            <div key={item.title} className="bg-background p-5">
                                <h3 className="text-sm font-medium">{item.title}</h3>
                                <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.body}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            <section>
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <Card>
                        <CardContent className="flex flex-col items-center gap-4 p-8 text-center sm:p-12">
                            <h2 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
                                注册之后，先建一个班试试。
                            </h2>
                            <p className="max-w-xl text-sm leading-6 text-muted-foreground">
                                7 天标准授权：备课、发任务、看学员提交、批改、看进度。最多 1 位老师带 7 名学员。
                            </p>
                            <div className="mt-2 flex flex-wrap justify-center gap-3">
                                <ButtonLink href={signupUrl}>免费注册试用</ButtonLink>
                                <ButtonLink href="/pricing" variant="outline">
                                    查看价格
                                </ButtonLink>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </section>
        </>
    );
}
