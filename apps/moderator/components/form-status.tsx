"use client";

import { AlertTriangle } from "lucide-react";

import { ToastAlert } from "@zentrix/ui/components/toast-alert";
import { AlertDescription } from "@zentrix/ui/components/alert";

/** 管理端变更类表单的统一结果提示。 */
export function StatusNotice({ status }: { status?: "saved" | "error" }) {
    if (status === "error") {
        return (
            <ToastAlert role="alert" variant="destructive">
                <AlertTriangle aria-hidden="true" />
                <AlertDescription>操作未完成，请检查输入并重试。</AlertDescription>
            </ToastAlert>
        );
    }
    if (status === "saved") {
        return (
            <ToastAlert role="status">
                <AlertDescription>已保存。</AlertDescription>
            </ToastAlert>
        );
    }
    return null;
}
