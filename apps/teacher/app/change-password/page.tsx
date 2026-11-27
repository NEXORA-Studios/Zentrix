import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/ui/components/card";
import { LocaleToggle, ThemeToggle } from "@zentrix/app-shell";
import { ChangePasswordForm } from "@/components/change-password-form";
import { getLocale } from "@/lib/i18n";
import { getMessages } from "@/lib/messages";
import { requireTeacher } from "@/lib/teacher-session";

/**
 * UI_PLAN = `
 * 页面结构：修改密码表单：当前密码、新密码、确认新密码、提交状态和结果反馈。
 * 数据与交互接入：requireTeacher({ allowPasswordChange: true }) 保留必要访问；接 ChangePasswordForm 和 change-password action。
 * `;
 */
export default async function TeacherChangePasswordPage() {
    const { profile } = await requireTeacher({ allowPasswordChange: true });
    const locale = await getLocale();
    const copy = getMessages(locale);
    return (
        <main className="min-h-dvh bg-background text-foreground">
            <header className="flex min-h-16 items-center justify-between border-b border-border px-4 sm:px-8">
                <a
                    className="flex min-h-11 items-center gap-2 rounded-md font-bold focus-visible:outline-2 focus-visible:outline-ring"
                    href="/">
                    ZENTRIX
                </a>
                <div className="flex items-center gap-2">
                    <ThemeToggle locale={locale} />
                    <LocaleToggle locale={locale} />
                </div>
            </header>
            <div className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-lg items-center px-5 py-10">
                <Card
                    aria-labelledby="change-password-title"
                    className="w-full [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(8)]">
                    <CardHeader>
                        <CardTitle>
                            <h1 className="text-xl font-semibold" id="change-password-title">
                                {copy.changePassword.title}
                            </h1>
                        </CardTitle>
                        <CardDescription>{copy.changePassword.subtitle}</CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-4">
                        <ChangePasswordForm copy={copy.changePassword} />
                    </CardContent>
                </Card>
            </div>
        </main>
    );
}
