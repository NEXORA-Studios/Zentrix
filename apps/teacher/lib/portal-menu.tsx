import { BookOpenText, ClipboardCheck, CreditCard, GraduationCap, LayoutDashboard } from "lucide-react";
import type { BranchedMenuItem } from "@zentrix/package-shadcn_ui/components/BranchedMenu";

export const portalMenu: BranchedMenuItem[] = [
    {
        label: "教学工作台",
        children: [
            { value: "/portal", label: "教学概览", icon: <LayoutDashboard aria-hidden="true" className="size-4" /> },
            { value: "/portal/courses", label: "我的课程", icon: <BookOpenText aria-hidden="true" className="size-4" /> },
            { value: "/portal/classes", label: "我的班级", icon: <GraduationCap aria-hidden="true" className="size-4" /> },
            { value: "/portal/grading", label: "待批改", icon: <ClipboardCheck aria-hidden="true" className="size-4" /> },
            { value: "/portal/settings", label: "订阅与账单", icon: <CreditCard aria-hidden="true" className="size-4" /> },
        ],
    },
];
