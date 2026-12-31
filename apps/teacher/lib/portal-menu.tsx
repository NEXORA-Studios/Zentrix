import { BookOpenText, ClipboardCheck, CreditCard, GraduationCap, LayoutDashboard } from "lucide-react";
import type { BranchedMenuItem } from "@zentrix/package-shadcn_ui/components/BranchedMenu";

import { portalHref } from "./workspace";

export const teacherMenu = (workspace?: string): BranchedMenuItem[] => [
    {
        label: "教学工作台",
        children: [
            {
                value: portalHref("", workspace),
                label: "教学概览",
                icon: <LayoutDashboard aria-hidden="true" className="size-4" />,
            },
            {
                value: portalHref("/classes", workspace),
                label: "我的班级",
                icon: <GraduationCap aria-hidden="true" className="size-4" />,
            },
            {
                value: portalHref("/grading", workspace),
                label: "待批改",
                icon: <ClipboardCheck aria-hidden="true" className="size-4" />,
            },
        ],
    },
    {
        label: "个人账号",
        children: [
            { value: "/courses", label: "个人课程库", icon: <BookOpenText aria-hidden="true" className="size-4" /> },
            { value: "/settings", label: "订阅与账单", icon: <CreditCard aria-hidden="true" className="size-4" /> },
        ],
    },
];

export const portalMenu = teacherMenu();
