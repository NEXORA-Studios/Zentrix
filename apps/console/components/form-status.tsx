"use client";

import { useEffect, useRef } from "react";
import { AlertTriangle } from "lucide-react";

import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription } from "@zentrix/package-shadcn_ui/components/alert";
import { MODERATOR_FORM_SAVED_EVENT } from "@/components/moderator-item-dialog";

/** 管理端变更类表单的统一结果提示。 */
export function StatusNotice({ status }: { status?: "saved" | "error" }) {
    const noticeRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (status === "saved") {
            window.dispatchEvent(
                new CustomEvent(MODERATOR_FORM_SAVED_EVENT, { detail: noticeRef.current?.closest("form") ?? null })
            );
        }
    }, [status]);
    if (status === "error") {
        return (
            <div ref={noticeRef}>
                <ToastAlert role="alert" variant="destructive">
                    <AlertTriangle aria-hidden="true" />
                    <AlertDescription>操作未完成，请检查输入并重试。</AlertDescription>
                </ToastAlert>
            </div>
        );
    }
    if (status === "saved") {
        return (
            <div ref={noticeRef}>
                <ToastAlert role="status">
                    <AlertDescription>已保存。</AlertDescription>
                </ToastAlert>
            </div>
        );
    }
    return null;
}
