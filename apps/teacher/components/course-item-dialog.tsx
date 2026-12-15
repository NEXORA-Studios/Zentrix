"use client";

import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@zentrix/ui/components/dialog";
import { cn } from "@zentrix/ui/lib/utils";

export function CourseItemDialog({
    title,
    description,
    trigger,
    children,
    variant = "row",
}: {
    title: string;
    description: string;
    trigger: ReactNode;
    children: ReactNode;
    variant?: "row" | "add";
}) {
    return (
        <Dialog>
            <DialogTrigger
                aria-label={title}
                className={cn(
                    "flex min-h-12 w-full items-center gap-3 px-4 py-3 text-start transition-colors outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                    variant === "row" ? "justify-between border-y" : "mt-4 justify-center rounded-xl border border-dashed"
                )}>
                {trigger}
                {variant === "row" ? <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" /> : null}
            </DialogTrigger>
            <DialogContent className="flex max-h-[calc(100dvh-2rem)] min-w-0 flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
                <DialogHeader className="shrink-0 border-b p-4 pe-12">
                    <DialogTitle className="wrap-anywhere">{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>
                <div className="min-h-0 min-w-0 overflow-y-auto overscroll-contain p-4 sm:p-6">{children}</div>
            </DialogContent>
        </Dialog>
    );
}
