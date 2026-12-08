import { Fragment } from "react";
import { UserRound } from "lucide-react";

import { Badge } from "@zentrix/ui/components/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/ui/components/card";
import { Separator } from "@zentrix/ui/components/separator";

type StudentProfileProps = {
    displayName: string;
    username: string;
};

export function StudentProfile({ displayName, username }: StudentProfileProps) {
    const details = [
        { label: "姓名", value: displayName },
        { label: "用户名", value: username },
        { label: "身份", value: <Badge variant="secondary">学员</Badge> },
    ];

    return (
        <section aria-labelledby="profile-title" className="w-full px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <header className="flex flex-col gap-2">
                <h1 className="text-2xl font-semibold tracking-tight" id="profile-title">
                    个人中心
                </h1>
                <p className="text-sm leading-6 text-muted-foreground">查看你的账号信息。</p>
            </header>

            <Card aria-labelledby="profile-account-title" className="mt-8 w-full gap-0 py-0">
                <CardHeader className="border-b py-5">
                    <CardTitle id="profile-account-title" className="flex items-center gap-2">
                        <UserRound aria-hidden="true" className="text-muted-foreground" />
                        账号资料
                    </CardTitle>
                    <CardDescription>由管理员维护的账号信息</CardDescription>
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
        </section>
    );
}
