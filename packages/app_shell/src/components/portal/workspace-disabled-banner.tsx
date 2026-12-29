import { AlertTriangle } from "lucide-react";
import type { ReactNode } from "react";

export function WorkspaceDisabledBanner({ title, reason, children }: { title: string; reason: string; children: ReactNode }) {
    return (
        <div
            className="flex items-center gap-2 border-b border-destructive/30 bg-destructive/10 px-5 py-3 text-sm text-destructive md:px-8"
            role="status">
            <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
            <span>
                <strong>{title}。</strong>
                {reason && `${reason}。`}
                {children}
            </span>
        </div>
    );
}
