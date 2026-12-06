import { BookOpen, CircleUserRound, LayoutDashboard, UsersRound } from "lucide-react";
import type { BranchedMenuItem } from "@zentrix/ui/components/BranchedMenu";

export const portalMenu: BranchedMenuItem[] = [
    {
        label: "学习空间",
        children: [
            { value: "/portal", label: "学习首页", icon: <LayoutDashboard aria-hidden="true" className="size-4" /> },
            { value: "/portal/courses", label: "我的课程", icon: <BookOpen aria-hidden="true" className="size-4" /> },
            { value: "/portal/classes", label: "我的班级", icon: <UsersRound aria-hidden="true" className="size-4" /> },
        ],
    },
    {
        label: "账号",
        children: [
            { value: "/portal/profile", label: "个人中心", icon: <CircleUserRound aria-hidden="true" className="size-4" /> },
        ],
    },
];
