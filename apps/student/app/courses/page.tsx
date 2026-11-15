import { ArrowRight, BookOpen, GraduationCap } from "lucide-react";
import { WorkspaceShell } from "@zentrix/app-shell";
import { getLocale } from "@/lib/i18n";
import { messages } from "@/lib/messages";
import { requireStudent } from "@/lib/student-session";

function one<T>(relation: T | T[] | null | undefined): T | null {
    if (Array.isArray(relation)) return relation[0] ?? null;
    return relation ?? null;
}

export default async function StudentCoursesPage() {
    const [{ supabase, profile }, locale] = await Promise.all([requireStudent(), getLocale()]);
    const copy = messages[locale];
    const nav = [
        { label: copy.nav.home, href: "/", icon: GraduationCap },
        { label: copy.nav.courses, href: "/courses", icon: BookOpen },
        { label: copy.nav.classes, href: "/classes", icon: GraduationCap },
        { label: copy.nav.profile, href: "/profile", icon: GraduationCap },
    ];

    const { data: offerings, error } = await supabase
        .from("class_course_offerings")
        .select(
            "id, name, status, class_id, course_version_id, classes!inner(id, name), course_versions!inner(id, title, version_number)"
        )
        .order("started_at", { ascending: false });

    if (error) {
        return (
            <WorkspaceShell activeHref="/courses" items={nav} locale={locale} roleLabel={copy.role} workspace={copy.workspace}>
                <p className="border-y border-destructive/40 py-4 text-sm text-destructive" role="alert">
                    {copy.common.error}
                </p>
            </WorkspaceShell>
        );
    }

    const items = offerings ?? [];
    const offeringIds = items.map((item) => item.id);
    const versionIds = [...new Set(items.map((item) => item.course_version_id))];
    const [lessonResult, progressResult] = await Promise.all([
        versionIds.length
            ? supabase.from("lessons").select("id, course_version_id, required").in("course_version_id", versionIds)
            : Promise.resolve({ data: [], error: null }),
        offeringIds.length
            ? supabase
                  .from("learning_records")
                  .select("offering_id, lesson_id, completed_at")
                  .eq("student_id", profile.user_id)
                  .in("offering_id", offeringIds)
            : Promise.resolve({ data: [], error: null }),
    ]);
    const lessons = lessonResult.data ?? [];
    const completed = new Set(
        (progressResult.data ?? [])
            .filter((record) => record.completed_at)
            .map((record) => `${record.offering_id}:${record.lesson_id}`)
    );

    return (
        <WorkspaceShell activeHref="/courses" items={nav} locale={locale} roleLabel={copy.role} workspace={copy.workspace}>
            <div className="flex flex-col gap-7">
                <header className="flex flex-col gap-1.5">
                    <h1 className="text-2xl font-semibold">{copy.courses.title}</h1>
                    <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{copy.courses.subtitle}</p>
                </header>
                {items.length ? (
                    <ul className="divide-y divide-border border-y border-border">
                        {items.map((item) => {
                            const version = one(item.course_versions);
                            const classInfo = one(item.classes);
                            const required = lessons.filter(
                                (lesson) => lesson.course_version_id === item.course_version_id && lesson.required
                            );
                            const done = required.filter((lesson) => completed.has(`${item.id}:${lesson.id}`)).length;
                            const progress = required.length ? Math.round((done / required.length) * 100) : 0;
                            return (
                                <li className="py-5" key={item.id}>
                                    <div className="flex flex-wrap items-start justify-between gap-4">
                                        <div className="flex min-w-0 items-start gap-3">
                                            <span className="grid size-10 shrink-0 place-items-center rounded-md bg-secondary text-secondary-foreground">
                                                <BookOpen aria-hidden="true" className="size-5" />
                                            </span>
                                            <div className="min-w-0">
                                                <h2 className="font-semibold">{version?.title ?? item.name}</h2>
                                                <p className="mt-1 text-sm text-muted-foreground">
                                                    {classInfo?.name ?? item.name} · v{version?.version_number}
                                                </p>
                                                <p className="mt-1 text-sm text-muted-foreground">
                                                    {done}/{required.length} {copy.home.completed}
                                                </p>
                                            </div>
                                        </div>
                                        <a
                                            className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                            href={`/courses/${item.id}`}>
                                            {copy.courses.open}
                                            <ArrowRight aria-hidden="true" className="size-4" />
                                        </a>
                                    </div>
                                    <div
                                        aria-label={`${progress}%`}
                                        aria-valuemax={100}
                                        aria-valuemin={0}
                                        aria-valuenow={progress}
                                        className="mt-4 ml-13 h-1.5 overflow-hidden rounded-full bg-muted"
                                        role="progressbar">
                                        <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <p className="border-y border-border py-5 text-sm text-muted-foreground">{copy.courses.empty}</p>
                )}
            </div>
        </WorkspaceShell>
    );
}
