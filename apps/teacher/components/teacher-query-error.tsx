"use client";

import type { ReactNode } from "react";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alert, AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { Button } from "@zentrix/package-shadcn_ui/components/button";

export function TeacherQueryError({ title, children }: { title: string; children: ReactNode }) {
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    return (
        <Alert role="alert" variant="destructive">
            <AlertTitle>{title}</AlertTitle>
            <AlertDescription>
                <p>{children}</p>
                <Button
                    className="mt-2"
                    disabled={pending}
                    onClick={() => startTransition(() => router.refresh())}
                    type="button"
                    variant="outline">
                    {pending ? "正在重试…" : "重试"}
                </Button>
            </AlertDescription>
        </Alert>
    );
}
