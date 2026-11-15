import { CircleUserRound, GraduationCap, LogOut, UsersRound, BookOpen } from "lucide-react";
import { WorkspaceShell } from "@zentrix/app-shell";
import { signOutAction } from "@/app/actions/auth";
import { getLocale } from "@/lib/i18n";
import { messages } from "@/lib/messages";
import { requireStudent } from "@/lib/student-session";

export default async function StudentProfilePage() {
    const [{ profile }, locale] = await Promise.all([requireStudent(), getLocale()]);
    const copy = messages[locale];
    const nav = [
        { label: copy.nav.home, href: "/", icon: GraduationCap },
        { label: copy.nav.courses, href: "/courses", icon: BookOpen },
        { label: copy.nav.classes, href: "/classes", icon: UsersRound },
        { label: copy.nav.profile, href: "/profile", icon: CircleUserRound },
    ];

    return (
        <WorkspaceShell activeHref="/profile" items={nav} locale={locale} roleLabel={copy.role} workspace={copy.workspace}>
            <div className="flex flex-col gap-7">
                <header className="flex flex-col gap-1.5">
                    <h1 className="text-2xl font-semibold">{copy.profile.title}</h1>
                    <p className="text-sm leading-6 text-muted-foreground">{copy.profile.subtitle}</p>
                </header>
                <dl className="grid max-w-2xl grid-cols-1 divide-y divide-border border-y border-border sm:grid-cols-[10rem_minmax(0,1fr)]">
                    <dt className="py-3 text-sm text-muted-foreground sm:py-4">{copy.profile.displayName}</dt>
                    <dd className="py-3 font-medium sm:py-4">{profile.display_name}</dd>
                    <dt className="py-3 text-sm text-muted-foreground sm:py-4">{copy.profile.username}</dt>
                    <dd className="py-3 font-medium break-all sm:py-4">{profile.username}</dd>
                    <dt className="py-3 text-sm text-muted-foreground sm:py-4">{copy.profile.role}</dt>
                    <dd className="py-3 font-medium sm:py-4">{copy.profile.student}</dd>
                </dl>
                <form action={signOutAction}>
                    <button
                        className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-semibold hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        type="submit">
                        <LogOut aria-hidden="true" className="size-4" />
                        {copy.profile.signOut}
                    </button>
                </form>
            </div>
        </WorkspaceShell>
    );
}
