"use client";

import { ArrowUpRight, GraduationCap, Presentation, ShieldCheck } from "lucide-react";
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
        body: "建课与版本、安排班级、批改提交、看班级进度。",
        href: entryPoints.teacher,
        Icon: Presentation,
    },
    {
        name: "管理端",
        body: "账号与班级、课程审核、审计记录。",
        href: entryPoints.moderator,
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
