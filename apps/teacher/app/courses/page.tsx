import { BookOpenText, CirclePlus, GraduationCap, ClipboardCheck, LayoutDashboard, Settings2 } from "lucide-react";
import { WorkspaceShell } from "@zentrix/app-shell";
import { createCourseAction } from "@/app/actions/courses";
import { getLocale } from "@/lib/i18n";
import { getMessages } from "@/lib/messages";
import { requireTeacher } from "@/lib/teacher-session";

export default async function TeacherCoursesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
    const [{ supabase }, locale, params] = await Promise.all([requireTeacher(), getLocale(), searchParams]);
    const copy = getMessages(locale);
    const nav = [
        { label: copy.nav.overview, href: "/", icon: LayoutDashboard },
        { label: copy.nav.courses, href: "/courses", icon: BookOpenText },
        { label: copy.nav.classes, href: "/classes", icon: GraduationCap },
        { label: copy.nav.grading, href: "/grading", icon: ClipboardCheck },
        { label: copy.nav.settings, href: "/settings", icon: Settings2 },
    ];
    const { data: courses, error } = await supabase
        .from("courses")
        .select("id, slug, title, summary, status, updated_at")
        .order("updated_at", { ascending: false });

    return (
        <WorkspaceShell activeHref="/courses" items={nav} locale={locale} roleLabel={copy.role} workspace={copy.workspace}>
            <div className="flex flex-col gap-7">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div className="flex flex-col gap-1.5">
                        <h1 className="text-2xl font-semibold">{copy.coursesPage.title}</h1>
                        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{copy.coursesPage.subtitle}</p>
                    </div>
                    <a
                        className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        href="#create-course">
                        <CirclePlus aria-hidden="true" className="size-4" />
                        {copy.coursesPage.create}
                    </a>
                </header>

                {error ? (
                    <p className="text-sm text-destructive" role="alert">
                        {copy.common.error}
                    </p>
                ) : null}
                {params.error ? (
                    <p className="text-sm text-destructive" role="alert">
                        {copy.common.saveFailed}
                    </p>
                ) : null}
                {courses?.length ? (
                    <ul className="divide-y divide-border border-y border-border">
                        {courses.map((course) => (
                            <li className="flex flex-wrap items-center justify-between gap-4 py-4" key={course.id}>
                                <div className="min-w-0">
                                    <h2 className="font-semibold">{course.title}</h2>
                                    <p className="mt-1 text-sm text-muted-foreground">
                                        {course.slug}
                                        {course.summary ? ` · ${course.summary}` : ""}
                                    </p>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span
                                        className={`z-state z-state-${course.status === "published" ? "good" : course.status === "in_review" ? "warning" : "muted"}`}>
                                        {copy.coursesPage.status[course.status as keyof typeof copy.coursesPage.status] ??
                                            copy.common.unavailable}
                                    </span>
                                    <a
                                        className="inline-flex min-h-10 items-center rounded-md px-3 text-sm font-semibold text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                        href={`/courses/${course.id}`}>
                                        {copy.coursesPage.edit}
                                    </a>
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : !error ? (
                    <p className="border-y border-border py-5 text-sm text-muted-foreground">{copy.coursesPage.empty}</p>
                ) : null}

                <section aria-labelledby="create-course-title" className="border-t border-border pt-6" id="create-course">
                    <h2 className="mb-4 text-base font-semibold" id="create-course-title">
                        {copy.coursesPage.create}
                    </h2>
                    <form action={createCourseAction} className="grid max-w-3xl gap-4 sm:grid-cols-2">
                        <label className="flex flex-col gap-2 text-sm font-medium">
                            {copy.coursesPage.newTitle}
                            <input
                                className="min-h-11 rounded-md border border-input bg-background px-3 font-normal"
                                maxLength={180}
                                name="title"
                                required
                            />
                        </label>
                        <label className="flex flex-col gap-2 text-sm font-medium">
                            {copy.coursesPage.newSlug}
                            <input
                                className="min-h-11 rounded-md border border-input bg-background px-3 font-mono font-normal"
                                maxLength={100}
                                name="slug"
                                pattern="[a-z0-9-]{2,100}"
                                required
                            />
                        </label>
                        <label className="flex flex-col gap-2 text-sm font-medium sm:col-span-2">
                            {copy.coursesPage.newSummary}
                            <textarea
                                className="min-h-20 rounded-md border border-input bg-background px-3 py-2 font-normal"
                                maxLength={4000}
                                name="summary"
                            />
                        </label>
                        <div className="sm:col-span-2">
                            <button
                                className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                type="submit">
                                <CirclePlus aria-hidden="true" className="size-4" />
                                {copy.coursesPage.create}
                            </button>
                        </div>
                    </form>
                </section>
            </div>
        </WorkspaceShell>
    );
}
