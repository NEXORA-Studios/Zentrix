import { LocaleToggle, ThemeToggle } from "@zentrix/app-shell";
import { getLocale } from "@/lib/i18n";
import { getMessages } from "@/lib/messages";
import { LoginForm } from "@/components/login-form";

export default async function TeacherLoginPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
    const locale = await getLocale();
    const copy = getMessages(locale);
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
                    className="flex min-h-11 items-center gap-2 rounded-md text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    href="/">
                    <span
                        aria-hidden="true"
                        className="grid size-8 place-items-center rounded-md bg-primary font-bold text-primary-foreground">
                        Z
                    </span>
                    <span className="text-sm font-bold">ZENTRIX</span>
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
                        {locale === "en" ? "A clear view of teaching and learner progress." : "清晰掌握教学安排与学员进度。"}
                    </h2>
                    <p className="mt-4 max-w-lg leading-7 text-muted-foreground">
                        {locale === "en"
                            ? "Sign in with the account provided by your administrator."
                            : "使用管理员分配的教师账号登录。"}
                    </p>
                </section>
                <section
                    aria-labelledby="login-title"
                    className="w-full rounded-lg border border-border bg-card p-6 shadow-sm sm:p-8">
                    <div className="mb-7">
                        <h1 className="text-xl font-semibold" id="login-title">
                            {copy.login.title}
                        </h1>
                        <p className="mt-2 text-sm leading-6 text-muted-foreground">{copy.login.subtitle}</p>
                    </div>
                    {startupError ? (
                        <p className="mb-4 text-sm text-destructive" role="alert">
                            {startupError}
                        </p>
                    ) : null}
                    <LoginForm copy={copy.login} />
                </section>
            </div>
        </main>
    );
}
