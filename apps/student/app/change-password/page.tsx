import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/ui/components/card";
import { ThemeToggle, ChangePasswordForm } from "@zentrix/app-shell";
import { changePasswordAction } from "@/app/actions/change-password";
import { requireStudentPasswordChange } from "@/lib/student-session";

export const metadata: Metadata = { title: "设置新密码 · 泽拓计划" };

export default async function ChangePasswordPage() {
    const { profile } = await requireStudentPasswordChange();
    if (!profile.must_change_password) redirect("/portal");

    return (
        <main className="flex min-h-svh flex-col items-center justify-center bg-muted px-5 py-10">
            <div className="flex w-full max-w-lg flex-col gap-6">
                <header className="flex items-center justify-between gap-4">
                    <a
                        className="flex min-h-11 items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                        href="/portal">
                        <img alt="" className="size-9 rounded-lg" height={36} src="/images/zentrix-logo.png" width={36} />
                        <span className="text-sm font-semibold">泽拓计划 / 学员端</span>
                    </a>
                    <ThemeToggle className="size-11" />
                </header>
                <Card>
                    <CardHeader className="gap-2">
                        <CardTitle>
                            <h1 className="text-2xl font-semibold">设置新密码</h1>
                        </CardTitle>
                        <CardDescription>首次登录需要更改管理员提供的临时密码。</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <ChangePasswordForm action={changePasswordAction} />
                    </CardContent>
                </Card>
            </div>
        </main>
    );
}
