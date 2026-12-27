import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/package-shadcn_ui/components/card";
import { ThemeToggle } from "../theme/theme-toggle";
import { FieldDescription } from "@zentrix/package-shadcn_ui/components/field";

type AuthCardProps = {
    children: React.ReactNode;
    title: string;
    description: string;
    roleLabel: string;
    footer: string;
    loginHref: string;
    logoSrc: string;
    coverSrc: string;
};

/** Shared form-and-image layout based on shadcn/ui login-04 and signup-04. */
export function AuthCard({ children, title, description, roleLabel, footer, loginHref, logoSrc, coverSrc }: AuthCardProps) {
    return (
        <main className="flex min-h-svh flex-col items-center justify-center bg-muted p-6 md:p-10">
            <div className="flex w-full max-w-sm flex-col gap-6 md:max-w-4xl">
                <header className="flex items-center justify-between gap-4">
                    <a
                        className="flex min-h-11 items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                        href={loginHref}
                        aria-label={`ZENTRIX ${roleLabel}登录`}>
                        <img alt="" className="size-8 rounded-lg" height={32} src={logoSrc} width={32} />
                        <span className="text-sm font-semibold tracking-tight">ZENTRIX</span>
                        <span className="text-sm text-muted-foreground">/</span>
                        <span className="text-sm text-muted-foreground">{roleLabel}</span>
                    </a>
                    <ThemeToggle className="size-11" />
                </header>
                <Card aria-labelledby="auth-title" className="overflow-hidden p-0">
                    <CardContent className="grid p-0 md:grid-cols-2">
                        <div className="flex min-w-0 flex-col justify-center gap-6 p-6 md:p-8">
                            <CardHeader className="gap-2 p-0 text-center">
                                <CardTitle>
                                    <h1 className="text-2xl font-bold" id="auth-title">
                                        {title}
                                    </h1>
                                </CardTitle>
                                <CardDescription>{description}</CardDescription>
                            </CardHeader>
                            {children}
                        </div>
                        <div aria-hidden="true" className="relative hidden bg-muted md:block">
                            <img
                                alt=""
                                className="absolute inset-0 size-full object-cover"
                                height={1200}
                                src={coverSrc}
                                width={900}
                            />
                        </div>
                    </CardContent>
                </Card>
                <FieldDescription className="px-6 text-center">{footer}</FieldDescription>
            </div>
        </main>
    );
}
