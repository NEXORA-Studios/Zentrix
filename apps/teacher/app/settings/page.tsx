import { Button } from "@zentrix/ui/components/button";
import { CircleUserRound, GraduationCap, BookOpenText, UsersRound } from "lucide-react";
import { WorkspaceShell } from "@zentrix/app-shell";
import { signOutAction } from "@/app/actions/auth";
import { getLocale, getTranslations } from "next-intl/server";
import { requireTeacher } from "@/lib/teacher-session";

/**
 * UI_PLAN = `
 * 页面结构：账户设置：展示教师个人信息、修改资料入口及密码管理入口；提供表单状态提示。
 * 数据与交互接入：profile 来自 requireTeacher()；复用已有账户/密码表单逻辑。
 * `;
 */
export default async function TeacherSettingsPage() {
    const [{ profile }, locale] = await Promise.all([requireTeacher(), getLocale()]);
    const t = await getTranslations();
    const nav = [
        { label: t("nav.overview"), href: "/", icon: CircleUserRound },
        { label: t("nav.courses"), href: "/courses", icon: BookOpenText },
        { label: t("nav.classes"), href: "/classes", icon: UsersRound },
        { label: t("nav.grading"), href: "/grading", icon: UsersRound },
        { label: t("nav.settings"), href: "/settings", icon: CircleUserRound },
    ];
    return (
        <WorkspaceShell activeHref="/settings" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
            <div className="flex flex-col gap-7">
                <header className="flex flex-col gap-1.5">
                    <h1 className="text-2xl font-semibold">{t("profile.title")}</h1>
                    <p className="text-sm leading-6 text-muted-foreground">{t("profile.subtitle")}</p>
                </header>
                <dl className="grid max-w-2xl grid-cols-1 divide-y divide-border border-y border-border sm:grid-cols-[10rem_minmax(0,1fr)]">
                    <dt className="py-3 text-sm text-muted-foreground sm:py-4">{t("profile.name")}</dt>
                    <dd className="py-3 font-medium sm:py-4">{profile.display_name}</dd>
                    <dt className="py-3 text-sm text-muted-foreground sm:py-4">{t("profile.username")}</dt>
                    <dd className="py-3 font-medium break-all sm:py-4">{profile.username}</dd>
                    <dt className="py-3 text-sm text-muted-foreground sm:py-4">{t("profile.role")}</dt>
                    <dd className="py-3 font-medium sm:py-4">{t("profile.teacher")}</dd>
                </dl>
                <form action={signOutAction}>
                    <Button variant="outline" className="min-h-11" type="submit">
                        {t("profile.signOut")}
                    </Button>
                </form>
            </div>
        </WorkspaceShell>
    );
}
