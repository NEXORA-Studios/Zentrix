import { Button } from "@zentrix/ui/components/button";
import { CircleUserRound, GraduationCap, LogOut, UsersRound, BookOpen } from "lucide-react";
import { WorkspaceShell } from "@zentrix/app-shell";
import { getTranslations } from "next-intl/server";
import { signOutAction } from "@/app/actions/auth";
import { requireStudent } from "@/lib/student-session";

/**
 * UI_PLAN = `
 * 页面结构：个人资料：展示用户名、姓名、角色/账户状态；提供可编辑资料表单及保存反馈。
 * 数据与交互接入：profile 来自 requireStudent()；表单接现有个人资料更新逻辑，不要把 user_id 当作可编辑字段。
 * `;
 */
export default async function StudentProfilePage() {
    const [{ profile }, t] = await Promise.all([requireStudent(), getTranslations()]);
    const nav = [
        { label: t("nav.home"), href: "/", icon: GraduationCap },
        { label: t("nav.courses"), href: "/courses", icon: BookOpen },
        { label: t("nav.classes"), href: "/classes", icon: UsersRound },
        { label: t("nav.profile"), href: "/profile", icon: CircleUserRound },
    ];

    return (
        <WorkspaceShell activeHref="/profile" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
            <div className="flex flex-col gap-7">
                <header className="flex flex-col gap-1.5">
                    <h1 className="text-2xl font-semibold">{t("profile.title")}</h1>
                    <p className="text-sm leading-6 text-muted-foreground">{t("profile.subtitle")}</p>
                </header>
                <dl className="grid max-w-2xl grid-cols-1 divide-y divide-border border-y border-border sm:grid-cols-[10rem_minmax(0,1fr)]">
                    <dt className="py-3 text-sm text-muted-foreground sm:py-4">{t("profile.displayName")}</dt>
                    <dd className="py-3 font-medium sm:py-4">{profile.display_name}</dd>
                    <dt className="py-3 text-sm text-muted-foreground sm:py-4">{t("profile.username")}</dt>
                    <dd className="py-3 font-medium break-all sm:py-4">{profile.username}</dd>
                    <dt className="py-3 text-sm text-muted-foreground sm:py-4">{t("profile.role")}</dt>
                    <dd className="py-3 font-medium sm:py-4">{t("profile.student")}</dd>
                </dl>
                <form action={signOutAction}>
                    <Button variant="outline" className="min-h-11" type="submit">
                        <LogOut aria-hidden="true" data-icon="inline-start" />
                        {t("profile.signOut")}
                    </Button>
                </form>
            </div>
        </WorkspaceShell>
    );
}
