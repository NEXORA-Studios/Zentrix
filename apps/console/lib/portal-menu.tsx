import {
    BookOpenCheck,
    Building2,
    CreditCard,
    GraduationCap,
    LayoutDashboard,
    Server,
    Settings2,
    UsersRound,
} from "lucide-react";
import type { BranchedMenuItem } from "@zentrix/package-shadcn_ui/components/BranchedMenu";

export const portalMenu: BranchedMenuItem[] = [
    {
        label: "平台运营",
        children: [
            { value: "/workspace/console", label: "平台概览", icon: <LayoutDashboard aria-hidden="true" className="size-4" /> },
            { value: "/workspace/console/users", label: "账号管理", icon: <UsersRound aria-hidden="true" className="size-4" /> },
            { value: "/workspace/console/organizations", label: "组织管理", icon: <Building2 aria-hidden="true" className="size-4" /> },
            { value: "/workspace/console/subscriptions", label: "订阅与账单", icon: <CreditCard aria-hidden="true" className="size-4" /> },
        ],
    },
    {
        label: "教学管理",
        children: [
            { value: "/workspace/console/classes", label: "班级管理", icon: <GraduationCap aria-hidden="true" className="size-4" /> },
            { value: "/workspace/console/courses", label: "课程审核", icon: <BookOpenCheck aria-hidden="true" className="size-4" /> },
        ],
    },
    {
        label: "平台配置",
        children: [
            { value: "/workspace/console/runtime", label: "运行管理", icon: <Server aria-hidden="true" className="size-4" /> },
            { value: "/workspace/console/settings", label: "全平台设置", icon: <Settings2 aria-hidden="true" className="size-4" /> },
        ],
    },
];
