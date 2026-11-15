import { LocaleToggle, ThemeToggle } from "@zentrix/app-shell";
import { getLocale } from "@/lib/i18n";
import { messages } from "@/lib/messages";
import { requireStudentPasswordChange } from "@/lib/student-session";
import { ChangePasswordForm } from "@/components/change-password-form";

export default async function ChangePasswordPage() {
    await requireStudentPasswordChange();
    const locale = await getLocale();
    const copy = messages[locale].changePassword;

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
            <div className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-lg items-center px-5 py-10">
                <section
                    aria-labelledby="password-title"
                    className="w-full rounded-lg border border-border bg-card p-6 shadow-sm sm:p-8">
                    <div className="mb-7">
                        <h1 className="text-xl font-semibold" id="password-title">
                            {copy.title}
                        </h1>
                        <p className="mt-2 text-sm leading-6 text-muted-foreground">{copy.subtitle}</p>
                    </div>
                    <ChangePasswordForm copy={copy} />
                </section>
            </div>
        </main>
    );
}
