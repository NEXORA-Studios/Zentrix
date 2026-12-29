import type { Metadata } from "next";

export const metadata: Metadata = { title: "组织管理端 · 泽拓计划" };

// The workbench page owns the shell because its links depend on searchParams.
export default function PortalLayout({ children }: { children: React.ReactNode }) {
    return children;
}
