"use client";

import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@zentrix/package-shadcn_ui/components/card";
import JellyRadio from "@zentrix/package-react_bits/components/JellyRadio";
import { Check } from "lucide-react";
import { useState } from "react";

import { ButtonLink } from "@/components/button-link";
import { contactEmails, signupUrl } from "@/lib/entry-points";

type Mode = "monthly" | "yearly" | "organization";

type Plan = {
    name: string;
    tagline: string;
    price: string;
    period?: string;
    note: string;
    capacity: string;
    features: string[];
    featured?: boolean;
    cta: { label: string; href: string };
};

const modes: { value: Mode; label: string }[] = [
    { value: "monthly", label: "个人月度订阅" },
    { value: "yearly", label: "个人年度订阅" },
    { value: "organization", label: "组织订阅" },
];

const modeNotes: Record<Mode, string> = {
    monthly: "按月付，随时可以停。也可以选年度订阅，省两个月。",
    yearly: "年付按 10 个月收，到期不自动续。",
    organization: "按账号数报价，同一组织内一个账号兼任多个角色只计一席。",
};

const individualPlans = [
    {
        name: "标准授权",
        tagline: "一个人带一个小班，够用。",
        capacity: 8,
        monthly: 49,
        yearly: 490,
        features: [
            "课程版本与班级教学",
            "备课、课程送审与章节检测",
            "Notebook 实训、自动测试与批改",
            "班级截止时间与学情",
        ],
    },
    {
        name: "专业授权",
        tagline: "教学功能与标准授权相同，可容纳更多账号。",
        capacity: 16,
        monthly: 99,
        yearly: 990,
        features: ["课程版本与班级教学", "备课、课程送审与章节检测", "Notebook 实训、自动测试与批改", "班级截止时间与学情"],
    },
];

const organizationPlans = [
    {
        name: "组织标准",
        tagline: "标准教学功能，组织统一付费。",
        features: ["席位与期限按合同约定", "组织管理员可查成员与订阅", "在线申请增购席位与开票", "平台协助调整成员与角色"],
    },
    {
        name: "组织专业",
        tagline: "目前教学功能和组织工作台与组织标准相同。",
        features: ["席位与期限按合同约定", "组织管理员可查成员与订阅", "在线申请增购席位与开票", "平台协助调整成员与角色"],
    },
];

function individualPlanToPlan(plan: (typeof individualPlans)[number], yearly: boolean): Plan {
    const amount = yearly ? plan.yearly : plan.monthly;
    const perMonth = Math.round(plan.yearly / 12);
    const saving = plan.monthly * 12 - plan.yearly;

    return {
        name: plan.name,
        tagline: plan.tagline,
        price: `¥${amount.toLocaleString("zh-CN")}`,
        period: yearly ? "/ 每年" : "/ 每月",
        note: yearly ? `折合 ¥${perMonth}/月，比按月付省 ¥${saving}` : `年付 ¥${plan.yearly}，省两个月`,
        capacity: `最多 ${plan.capacity} 个账号`,
        features: plan.features,
        featured: yearly && plan.monthly === 49,
        cta: { label: "免费注册试用", href: signupUrl },
    };
}

function organizationPlanToPlan(plan: (typeof organizationPlans)[number]): Plan {
    return {
        name: plan.name,
        tagline: plan.tagline,
        price: "按账号数报价",
        note: "教师、管理员、学员按账号计席",
        capacity: "按账号数",
        features: plan.features,
        cta: {
            label: "询价",
            href: `mailto:${contactEmails[0]}?subject=${encodeURIComponent(`ZENTRIX ${plan.name}询价`)}`,
        },
    };
}

export function PricingPlans() {
    const [mode, setMode] = useState<Mode>("monthly");
    const index = modes.findIndex((item) => item.value === mode);

    const panels = modes.map((item) => ({
        key: item.value,
        plans:
            item.value === "organization"
                ? organizationPlans.map(organizationPlanToPlan)
                : individualPlans.map((plan) => individualPlanToPlan(plan, item.value === "yearly")),
    }));

    return (
        <div className="flex flex-col items-center">
            <JellyRadio
                ariaLabel="订阅方式"
                items={modes}
                value={mode}
                onChange={(value) => setMode(value as Mode)}
                chipColor="var(--muted)"
                activeColor="var(--primary)"
                textColor="var(--muted-foreground)"
                activeTextColor="var(--primary-foreground)"
                radius={999}
                size="md"
            />
            <p aria-live="polite" className="mt-2 text-center text-xs text-muted-foreground">
                {modeNotes[mode]}
            </p>

            <div className="mt-10 w-full">
                <div className="@container relative overflow-hidden py-2 lg:mx-auto lg:max-w-[1600px]">
                    <div className="pointer-events-none absolute inset-y-0 left-0 z-10 hidden w-[calc((100cqw-min(78cqw,1200px))/2)] bg-linear-to-r from-background to-transparent lg:block" />
                    <div className="pointer-events-none absolute inset-y-0 right-0 z-10 hidden w-[calc((100cqw-min(78cqw,1200px))/2)] bg-linear-to-l from-background to-transparent lg:block" />

                    <div
                        style={{ transform: `translate3d(calc(-${index} * (min(78cqw, 1200px) + 1.5rem)), 0, 0)` }}
                        className="flex gap-6 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none max-lg:[transform:none]! lg:px-[calc((100cqw-min(78cqw,1200px))/2)]">
                        {panels.map((panel) => (
                            <div
                                key={panel.key}
                                inert={panel.key !== mode}
                                aria-hidden={panel.key !== mode}
                                className={
                                    panel.key === mode
                                        ? "w-full shrink-0 transition-opacity duration-300 lg:w-[min(78cqw,1200px)]"
                                        : "hidden w-full shrink-0 transition-opacity duration-300 lg:block lg:w-[min(78cqw,1200px)] lg:opacity-40"
                                }>
                                <div className="grid gap-4 lg:grid-cols-2">
                                    {panel.plans.map((plan) => (
                                        <Card
                                            key={plan.name}
                                            className={
                                                plan.featured ? "ring-2 ring-amber-400 dark:ring-amber-400/70" : undefined
                                            }>
                                            <CardHeader>
                                                <CardTitle>{plan.name}</CardTitle>
                                                <CardDescription>{plan.tagline}</CardDescription>
                                                <CardAction className="flex flex-col items-end gap-1">
                                                    {plan.featured ? (
                                                        <Badge
                                                            variant="outline"
                                                            className="border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-400/40 dark:bg-amber-400/10 dark:text-amber-200">
                                                            最多人选
                                                        </Badge>
                                                    ) : null}
                                                    <Badge variant="secondary">{plan.capacity}</Badge>
                                                </CardAction>
                                            </CardHeader>
                                            <CardContent>
                                                <p className="flex flex-wrap items-baseline gap-x-1">
                                                    <span
                                                        className={
                                                            panel.key === "organization"
                                                                ? "text-2xl font-semibold tracking-tight"
                                                                : "text-3xl font-semibold tracking-tight tabular-nums"
                                                        }>
                                                        {plan.price}
                                                    </span>
                                                    {plan.period ? (
                                                        <span className="text-sm text-muted-foreground">{plan.period}</span>
                                                    ) : null}
                                                </p>
                                                <p className="mt-1 text-xs text-muted-foreground">{plan.note}</p>
                                                <ul className="mt-4 flex flex-col gap-2">
                                                    {plan.features.map((feature) => (
                                                        <li key={feature} className="flex items-start gap-2 text-sm leading-6">
                                                            <Check className="mt-1 size-4 shrink-0 text-primary" />
                                                            {feature}
                                                        </li>
                                                    ))}
                                                </ul>
                                            </CardContent>
                                            <CardFooter className="mt-auto">
                                                <ButtonLink
                                                    href={plan.cta.href}
                                                    variant="outline"
                                                    className={
                                                        plan.featured
                                                            ? "w-full border-amber-300 bg-amber-100 text-amber-900 hover:bg-amber-200 hover:text-amber-950 dark:border-amber-400/40 dark:bg-amber-400/15 dark:text-amber-200 dark:hover:bg-amber-400/25 dark:hover:text-amber-100"
                                                            : "w-full"
                                                    }>
                                                    {plan.cta.label}
                                                </ButtonLink>
                                            </CardFooter>
                                        </Card>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
