"use client";

import { AlertTriangle } from "lucide-react";

import { Alert, AlertDescription } from "@zentrix/ui/components/alert";

/** 管理端变更类表单的统一结果提示。 */
export function StatusNotice({ status }: { status?: "saved" | "error" }) {
    if (status === "error") {
        return (
            <Alert role="alert" variant="destructive">
                <AlertTriangle aria-hidden="true" />
                <AlertDescription>操作未完成，请检查输入并重试。</AlertDescription>
            </Alert>
        );
    }
    if (status === "saved") {
        return (
            <Alert role="status">
                <AlertDescription>已保存。</AlertDescription>
            </Alert>
        );
    }
    return null;
}
