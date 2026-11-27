import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/ui/components/card";
import { Alert, AlertDescription } from "@zentrix/ui/components/alert";
import { LocaleToggle, ThemeToggle } from "@zentrix/app-shell";
import { LoginForm } from "@/components/login-form";
import { getLocale } from "@/lib/i18n";
import { messages } from "@/lib/messages";

/**
 * UI_PLAN = `
 * 页面结构：管理员登录表单：账号、密码、提交、错误反馈；按 next 参数登录后跳转，并提示密码更新状态。
 * 数据与交互接入：接现有 LoginForm 与认证 action；searchParams 和 locale 已解析。
 * `;
 */
export default async function ModeratorLoginPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
    const locale = await getLocale();
    const copy = messages[locale];
    const params = await searchParams;
    const startupError =
        params.status === "unavailable"
            ? copy.login.errors.unavailable
            : params.status === "wrong-role"
              ? copy.login.errors.wrongRole
              : null;
    return (
        <main className="min-h-dvh bg-background text-foreground">
            <header className="flex min-h-16 items-center justify-between border-b border-border px-4 sm:px-8">
                <a
                    aria-label="ZENTRIX"
                    className="flex min-h-11 items-center gap-2 rounded-md font-bold focus-visible:outline-2 focus-visible:outline-ring"
                    href="/">
                    <span
                        aria-hidden="true"
                        className="grid size-8 place-items-center rounded-md bg-primary text-primary-foreground">
                        Z
                    </span>
                    ZENTRIX
                </a>
                <div className="flex items-center gap-2">
                    <ThemeToggle locale={locale} />
                    <LocaleToggle locale={locale} />
                </div>
            </header>
            <div className="mx-auto grid min-h-[calc(100dvh-4rem)] w-full max-w-6xl items-center gap-10 px-5 py-10 md:grid-cols-[minmax(0,1fr)_minmax(19rem,25rem)] md:px-10">
                <section className="hidden max-w-xl md:block">
                    <p className="text-sm font-semibold text-primary">ZENTRIX</p>
                    <h2 className="mt-3 text-3xl leading-tight font-semibold">
                        {locale === "en" ? "A clear view of platform operations." : "清晰掌握平台运营与教学秩序。"}
                    </h2>
                    <p className="mt-4 max-w-lg leading-7 text-muted-foreground">
                        {locale === "en"
                            ? "Sign in with the initial administrator account."
                            : "使用一次性初始化命令创建的管理员账号登录。"}
                    </p>
                </section>
                <Card
                    aria-labelledby="login-title"
                    className="w-full [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(8)]">
                    <CardHeader>
                        <CardTitle>
                            <h1 className="text-xl font-semibold" id="login-title">
                                {copy.login.title}
                            </h1>
                        </CardTitle>
                        <CardDescription>{copy.login.subtitle}</CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-4">
                        {startupError ? (
                            <Alert variant="destructive" className="mb-4" role="alert">
                                <AlertDescription>{startupError}</AlertDescription>
                            </Alert>
                        ) : null}
                        <LoginForm copy={copy} />
                    </CardContent>
                </Card>
            </div>
        </main>
    );
}
