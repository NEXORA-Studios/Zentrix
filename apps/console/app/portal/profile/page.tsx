import { Fragment } from "react";
import type { Metadata } from "next";
import { UserRound } from "lucide-react";

import { SignOutForm } from "@zentrix/package-app_shell";
import { Badge } from "@zentrix/package-ui/components/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/package-ui/components/card";
import { Separator } from "@zentrix/package-ui/components/separator";
import { signOutAction } from "@/app/actions/auth";
import { requireAdmin } from "@/lib/admin-session";

export const metadata: Metadata = { title: "个人中心 · 泽拓计划" };

export default async function ModeratorProfilePage() {
    const { profile } = await requireAdmin();
    const details = [
        { label: "姓名", value: profile.display_name },
        { label: "用户名", value: profile.username },
        { label: "身份", value: <Badge variant="secondary">管理员</Badge> },
    ];

    return (
        <section aria-labelledby="profile-title" className="w-full px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <header className="flex flex-col gap-2">
                <h1 className="text-2xl font-semibold tracking-tight" id="profile-title">
                    个人中心
                </h1>
                <p className="text-sm leading-6 text-muted-foreground">查看管理员自己的账号信息。</p>
            </header>

            <Card aria-labelledby="profile-account-title" className="mt-8 w-full gap-0 py-0">
                <CardHeader className="border-b py-5">
                    <CardTitle className="flex items-center gap-2" id="profile-account-title">
                        <UserRound aria-hidden="true" className="text-muted-foreground" />
                        管理员账号资料
                    </CardTitle>
                    <CardDescription>由平台维护的管理员账号信息</CardDescription>
                </CardHeader>
                <CardContent className="py-1">
                    <dl>
                        {details.map(({ label, value }, index) => (
                            <Fragment key={label}>
                                {index > 0 ? <Separator /> : null}
                                <div className="grid min-w-0 grid-cols-1 gap-2 py-4 sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-center sm:gap-6">
                                    <dt className="text-sm text-muted-foreground">{label}</dt>
                                    <dd className="min-w-0 text-sm font-medium [overflow-wrap:anywhere]">{value}</dd>
                                </div>
                            </Fragment>
                        ))}
                    </dl>
                </CardContent>
            </Card>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card px-5 py-4">
                <div className="flex flex-col gap-0.5">
                    <p className="text-sm font-medium">退出当前管理员会话</p>
                    <p className="text-sm text-muted-foreground">在共用设备上工作时，请记得退出登录。</p>
                </div>
                <SignOutForm action={signOutAction} />
            </div>
        </section>
    );
}
