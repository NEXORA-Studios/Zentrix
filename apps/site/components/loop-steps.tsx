"use client";

import { BookOpen, ClipboardCheck, Code2, LineChart } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const steps = [
    {
        title: "备课",
        body: "课程先存成草稿，确认后发布成版本。章节、课时、检测题和实训任务一起编排，还能顺手夹一段示例代码。",
        note: "老师：改完发一版，正在上的班不受影响。",
        Icon: BookOpen,
    },
    {
        title: "上课",
        body: "学员在浏览器里打开 Notebook，说明文字和代码写在同一个文档里。点一下运行，结果直接回到页面。",
        note: "学员：不用装运行环境。",
        Icon: Code2,
    },
    {
        title: "批改",
        body: "提交先跑一遍自动测试，再进待批改列表。分数和评语写在提交上，学员在任务页就能看到最近几条反馈。",
        note: "老师：先看跑不过的，剩下的很快过。",
        Icon: ClipboardCheck,
    },
    {
        title: "学情",
        body: "班级完成率、截止时间、每个人做到第几课，都在同一个视图里。谁卡住了，不用再挨个去问。",
        note: "老师：下节课讲什么，看进度决定。",
        Icon: LineChart,
    },
];

const list = {
    hidden: {},
    show: { transition: { staggerChildren: 0.07 } },
};

const item = {
    hidden: { opacity: 0, y: 16 },
    show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE } },
};

export function LoopSteps() {
    const reduce = useReducedMotion();

    return (
        <motion.ol
            className="mt-10 grid gap-px overflow-hidden rounded-xl border bg-border md:grid-cols-2 lg:grid-cols-4"
            variants={list}
            initial={reduce ? false : "hidden"}
            whileInView="show"
            viewport={{ once: true, margin: "-72px" }}>
            {steps.map((step, index) => (
                <motion.li key={step.title} className="bg-background p-5" variants={item}>
                    <div className="flex items-center gap-2 text-muted-foreground">
                        <step.Icon className="size-4" />
                        <span className="text-xs tabular-nums">{String(index + 1).padStart(2, "0")}</span>
                    </div>
                    <h3 className="mt-4 text-base font-medium">{step.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.body}</p>
                    <p className="mt-4 border-t pt-3 text-xs text-foreground/70">{step.note}</p>
                </motion.li>
            ))}
        </motion.ol>
    );
}
