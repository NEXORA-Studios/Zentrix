"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";

import { Button } from "@zentrix/package-shadcn_ui/components/button";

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

export const MODERATOR_FORM_SAVED_EVENT = "moderator-course-dialog:saved";

function formValues(form: HTMLFormElement) {
    return JSON.stringify(
        Array.from(new FormData(form).entries()).map(([key, value]) =>
            value instanceof File ? [key, value.name, value.size, value.lastModified] : [key, value]
        )
    );
}

export function ModeratorItemDialog({
    title,
    description,
    trigger,
    children,
    className,
    contentClassName,
    triggerVariant = "row",
    closeOnSave = false,
}: {
    title: string;
    description: string;
    trigger: ReactNode;
    children: ReactNode;
    className?: string;
    contentClassName?: string;
    triggerVariant?: "row" | "button" | "primary";
    closeOnSave?: boolean;
}) {
    const [open, setOpen] = useState(false);
    const [confirmDiscard, setConfirmDiscard] = useState(false);
    const contentRef = useRef<HTMLDivElement>(null);
    const savedFormsRef = useRef<string[] | null>(null);

    // 弹窗内容在下一帧才挂载，基线必须在内容真正挂载时采集，否则会误报未保存修改。
    const captureBaseline = useCallback((node: HTMLDivElement | null) => {
        contentRef.current = node;
        savedFormsRef.current = node ? Array.from(node.querySelectorAll("form"), formValues) : null;
    }, []);
    const currentValues = () => (contentRef.current ? Array.from(contentRef.current.querySelectorAll("form"), formValues) : []);
    useEffect(() => {
        const markSaved = (event: Event) => {
            const form = (event as CustomEvent<HTMLFormElement | null>).detail;
            if (!form || !contentRef.current?.contains(form) || !savedFormsRef.current) return;
            const index = Array.from(contentRef.current.querySelectorAll("form")).indexOf(form);
            if (index < 0) return;
            const saved = [...savedFormsRef.current];
            saved[index] = formValues(form);
            savedFormsRef.current = saved;
            if (closeOnSave) setOpen(false);
        };
        window.addEventListener(MODERATOR_FORM_SAVED_EVENT, markSaved);
        return () => window.removeEventListener(MODERATOR_FORM_SAVED_EVENT, markSaved);
    }, [closeOnSave]);

    const handleOpenChange = (nextOpen: boolean, details: { cancel: () => void }) => {
        if (
            !nextOpen &&
            savedFormsRef.current !== null &&
            JSON.stringify(savedFormsRef.current) !== JSON.stringify(currentValues())
        ) {
            details.cancel();
            setConfirmDiscard(true);
            return;
        }
        setOpen(nextOpen);
    };

    const discardChanges = () => {
        setConfirmDiscard(false);
        savedFormsRef.current = null;
        setOpen(false);
    };

    return (
        <>
            <Dialog open={open} onOpenChange={handleOpenChange}>
                <DialogTrigger
                    aria-label={triggerVariant === "row" ? undefined : title}
                    render={
                        triggerVariant === "row" ? undefined : (
                            <Button size="lg" type="button" variant={triggerVariant === "primary" ? "default" : "outline"} />
                        )
                    }
                    className={cn(
                        triggerVariant === "row" &&
                            "flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-start transition-colors outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                        className
                    )}>
                    {trigger}
                    {triggerVariant === "row" ? (
                        <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
                    ) : null}
                </DialogTrigger>
                <DialogContent
                    className={cn(
                        "flex max-h-[calc(100dvh-2rem)] min-w-0 flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl",
                        contentClassName
                    )}
                    ref={captureBaseline}>
                    <DialogHeader className="shrink-0 border-b p-4 pe-12">
                        <DialogTitle className="wrap-anywhere">{title}</DialogTitle>
                        <DialogDescription>{description}</DialogDescription>
                    </DialogHeader>
                    <div className="min-h-0 min-w-0 overflow-y-auto overscroll-contain p-4 sm:p-6">{children}</div>
                </DialogContent>
            </Dialog>
            <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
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
