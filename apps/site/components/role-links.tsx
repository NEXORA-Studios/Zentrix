"use client";

import { ArrowUpRight, Building2, GraduationCap, Presentation, ShieldCheck } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

import { entryPoints } from "@/lib/entry-points";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const roles = [
    {
        name: "学员端",
        body: "上课、做章节检测、写 Notebook 实训、查看教师反馈。",
        href: entryPoints.student,
        Icon: GraduationCap,
    },
    {
        name: "教师端",
        body: "创建课程草稿、提交审核、安排已发布课程、批改提交和查看班级进度。",
        href: entryPoints.teacher,
        Icon: Presentation,
    },
    {
        name: "组织管理端",
        body: "查看成员、席位与订阅到期日，提交增购和开票申请，跟踪处理进度。",
        href: entryPoints.admin,
        Icon: Building2,
    },
    {
        name: "平台运维端",
        body: "仅供平台工作人员管理全平台账号与班级、审核发布课程、维护运行环境和查看审计记录。",
        href: entryPoints.console,
        Icon: ShieldCheck,
    },
];

const list = {
    hidden: {},
    show: { transition: { staggerChildren: 0.06 } },
};

const item = {
    hidden: { opacity: 0, y: 12 },
    show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};

export function RoleLinks() {
    const reduce = useReducedMotion();

    return (
        <motion.div
            className="divide-y overflow-hidden rounded-xl border bg-background"
            variants={list}
            initial={reduce ? false : "hidden"}
            whileInView="show"
            viewport={{ once: true, margin: "-72px" }}>
            {roles.map(({ name, body, href, Icon }) => (
                <motion.a
                    key={href}
                    href={href}
                    variants={item}
                    className="group flex items-start gap-4 p-5 transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset">
                    <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Icon className="size-4" />
                    </span>
                    <span className="min-w-0">
                        <span className="text-sm font-medium">{name}</span>
                        <span className="mt-1 block text-sm leading-6 text-muted-foreground">{body}</span>
                    </span>
                    <ArrowUpRight className="ms-auto size-4 shrink-0 self-center text-muted-foreground transition-transform duration-300 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none" />
                </motion.a>
            ))}
        </motion.div>
    );
}
