"use client";

import { isValidElement, useEffect } from "react";
import { toast } from "@zentrix/package-shadcn_ui/components/toast";
import type { ComponentProps, ReactNode } from "react";

type ToastAlertProps = Omit<ComponentProps<"div">, "children"> & {
    children?: ReactNode;
    variant?: "default" | "destructive";
    type?: "success" | "info" | "warning" | "error";
};

function textContent(node: ReactNode): string {
    if (node === null || node === undefined || typeof node === "boolean") return "";
    if (typeof node === "string" || typeof node === "number") return String(node);
    if (Array.isArray(node)) return node.map(textContent).join(" ");
    if (isValidElement<{ children?: ReactNode }>(node)) return textContent(node.props.children);
    return "";
}

/** Drop-in replacement for a page Alert that emits an accessible Sonner toast. */
export function ToastAlert({ children, variant, role, id: noticeId, type }: ToastAlertProps) {
    const message = textContent(children).replace(/\s+/g, " ").trim();

    useEffect(() => {
        if (!message) return;
        const id = noticeId ?? `page-notice:${message}`;
        const toastType =
            type === "error" || variant === "destructive" || role === "alert"
                ? "error"
                : type === "warning"
                  ? "warning"
                  : type === "success" || role === "status"
                    ? "success"
                    : "info";
        toast.add({ id, title: message, type: toastType, timeout: 5000 });
    }, [message, role, variant, noticeId, type]);

    return null;
}
