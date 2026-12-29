import { Building2 } from "lucide-react";
import type { BranchedMenuItem } from "@zentrix/package-shadcn_ui/components/BranchedMenu";

export const portalMenu = (homeHref: string): BranchedMenuItem[] => [
    {
        label: "组织管理",
        children: [
            {
                value: homeHref,
                label: "组织工作台",
                icon: <Building2 aria-hidden="true" className="size-4" />,
            },
        ],
    },
];
