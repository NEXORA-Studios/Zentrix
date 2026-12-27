"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";

import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@zentrix/package-shadcn_ui/components/alert-dialog";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@zentrix/package-shadcn_ui/components/dialog";
import { cn } from "@zentrix/package-shadcn_ui/lib/utils";

function formValues(form: HTMLFormElement) {
    return JSON.stringify(
        Array.from(new FormData(form).entries()).map(([key, value]) =>
            value instanceof File ? [key, value.name, value.size, value.lastModified] : [key, value]
        )
    );
}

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
    const [open, setOpen] = useState(false);
    const [discardConfirmationOpen, setDiscardConfirmationOpen] = useState(false);
    const dialogContentRef = useRef<HTMLDivElement>(null);
    const savedValuesRef = useRef<string[] | null>(null);

    // 弹窗内容在下一帧才挂载，基线必须在内容真正挂载时采集，否则会误报未保存修改。
    const captureBaseline = useCallback((node: HTMLDivElement | null) => {
        dialogContentRef.current = node;
        savedValuesRef.current = node ? Array.from(node.querySelectorAll("form"), formValues) : null;
    }, []);
    const currentValues = () =>
        dialogContentRef.current ? Array.from(dialogContentRef.current.querySelectorAll("form"), formValues) : [];

    useEffect(() => {
        const markSaved = (event: Event) => {
            const form = (event as CustomEvent<HTMLFormElement | null>).detail;
            if (!form || !dialogContentRef.current?.contains(form) || !savedValuesRef.current) return;
            const index = Array.from(dialogContentRef.current.querySelectorAll("form")).indexOf(form);
            if (index < 0) return;
            const savedValues = [...savedValuesRef.current];
            savedValues[index] = formValues(form);
            savedValuesRef.current = savedValues;
        };
        window.addEventListener("course-item-dialog:saved", markSaved);
        return () => window.removeEventListener("course-item-dialog:saved", markSaved);
    }, []);

    const handleOpenChange = (nextOpen: boolean, details: { reason: string; cancel: () => void }) => {
        if (
            !nextOpen &&
            savedValuesRef.current !== null &&
            JSON.stringify(savedValuesRef.current) !== JSON.stringify(currentValues())
        ) {
            details.cancel();
            setDiscardConfirmationOpen(true);
            return;
        }
        setOpen(nextOpen);
    };

    const discardChanges = () => {
        setDiscardConfirmationOpen(false);
        savedValuesRef.current = null;
        setOpen(false);
    };

    return (
        <>
            <Dialog open={open} onOpenChange={handleOpenChange}>
                <DialogTrigger
                    aria-label={title}
                    className={cn(
                        "flex min-h-12 w-full items-center gap-3 px-4 py-3 text-start transition-colors outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                        variant === "row" ? "justify-between border-y" : "mt-4 justify-center rounded-xl border border-dashed"
                    )}>
                    {trigger}
                    {variant === "row" ? <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" /> : null}
                </DialogTrigger>
                <DialogContent
                    className="flex max-h-[calc(100dvh-2rem)] min-w-0 flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl"
                    ref={captureBaseline}>
                    <DialogHeader className="shrink-0 border-b p-4 pe-12">
                        <DialogTitle className="wrap-anywhere">{title}</DialogTitle>
                        <DialogDescription>{description}</DialogDescription>
                    </DialogHeader>
                    <div className="min-h-0 min-w-0 overflow-y-auto overscroll-contain p-4 sm:p-6">{children}</div>
                </DialogContent>
            </Dialog>
            <AlertDialog open={discardConfirmationOpen} onOpenChange={setDiscardConfirmationOpen}>
                <AlertDialogContent
                    className="z-[70] bg-popover"
                    overlayClassName="z-[60] bg-black/35 supports-backdrop-filter:backdrop-blur-sm">
                    <AlertDialogHeader>
                        <AlertDialogTitle>丢弃未保存的修改？</AlertDialogTitle>
                        <AlertDialogDescription>当前内容尚未保存。丢弃后，这些修改将无法恢复。</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>继续编辑</AlertDialogCancel>
                        <AlertDialogAction variant="destructive" onClick={discardChanges}>
                            丢弃修改
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
