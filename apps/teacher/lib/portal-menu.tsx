import { BookOpenText, ClipboardCheck, GraduationCap, LayoutDashboard, Settings2 } from "lucide-react";
import type { BranchedMenuItem } from "@zentrix/ui/components/BranchedMenu";

export const portalMenu: BranchedMenuItem[] = [
    {
        label: "教学工作台",
        children: [
            { value: "/portal", label: "教学概览", icon: <LayoutDashboard aria-hidden="true" className="size-4" /> },
            { value: "/portal/courses", label: "我的课程", icon: <BookOpenText aria-hidden="true" className="size-4" /> },
            { value: "/portal/classes", label: "我的班级", icon: <GraduationCap aria-hidden="true" className="size-4" /> },
            { value: "/portal/grading", label: "待批改", icon: <ClipboardCheck aria-hidden="true" className="size-4" /> },
        ],
    },
    {
        label: "账号",
        children: [{ value: "/portal/settings", label: "个人设置", icon: <Settings2 aria-hidden="true" className="size-4" /> }],
    },
];
