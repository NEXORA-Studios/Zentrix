import { Fragment, type ReactNode } from "react";
import { LogOut, ShieldCheck, UserRound } from "lucide-react";

import { SignOutForm } from "@zentrix/package-app_shell";
import { Badge } from "@zentrix/package-ui/components/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/package-ui/components/card";
import { Separator } from "@zentrix/package-ui/components/separator";

export function AccountSettings({
    displayName,
    username,
    roleLabel,
    signOutAction,
    description,
    children,
}: {
    displayName: string;
    username: string;
    roleLabel: string;
    signOutAction: () => Promise<void>;
    description: string;
    children?: ReactNode;
}) {
    const details = [
        { label: "姓名", value: displayName },
        { label: "用户名", value: username },
        { label: "身份", value: <Badge variant="secondary">{roleLabel}</Badge> },
    ];

    return (
        <div className="flex w-full flex-col gap-8 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <header className="flex flex-col gap-2">
                <p className="flex items-center gap-2 text-sm font-medium text-primary">
                    <UserRound aria-hidden="true" />
                    账号
                </p>
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">个人设置</h1>
                <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">{description}</p>
            </header>

            <div className="grid gap-6 xl:max-w-4xl">
                <Card aria-labelledby="account-details-title" className="gap-0 py-0">
                    <CardHeader className="border-b py-5">
                        <CardTitle className="flex items-center gap-2" id="account-details-title">
                            <ShieldCheck aria-hidden="true" className="text-muted-foreground" />
                            账号资料
                        </CardTitle>
                        <CardDescription>由管理员维护，如需修改姓名或重置密码请联系管理员。</CardDescription>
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

                {children}

                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card px-5 py-4">
                    <div className="flex items-start gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                            <LogOut aria-hidden="true" />
                        </span>
                        <div className="flex flex-col gap-0.5">
                            <p className="text-sm font-medium">退出当前会话</p>
                            <p className="text-sm text-muted-foreground">在共用设备上工作时，请记得退出登录。</p>
                        </div>
                    </div>
                    <SignOutForm action={signOutAction} />
                </div>
            </div>
        </div>
    );
}
