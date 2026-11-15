import { ArrowLeft, ArrowRight, BookOpenCheck, GraduationCap, LockKeyhole, NotebookPen } from "lucide-react";
import { notFound } from "next/navigation";
import { WorkspaceShell } from "@zentrix/app-shell";
import { getLocale } from "@/lib/i18n";
import { messages } from "@/lib/messages";
import { requireStudent } from "@/lib/student-session";

function one<T>(relation: T | T[] | null | undefined): T | null {
    if (Array.isArray(relation)) return relation[0] ?? null;
    return relation ?? null;
}

type LessonMetadata = {
    id: string;
    course_version_id: string;
    slug: string;
    title: string;
    position: number;
    required: boolean;
};
type LessonAccess = { lesson_id: string; is_open: boolean; prerequisites_remaining: number; opens_at: string | null };
type TaskAccess = {
    task_id: string;
    slug: string;
    title: string;
    kind: "notebook" | "project";
    required: boolean;
    position: number;
    is_open: boolean;
    opens_at: string | null;
    due_at: string | null;
};
type LearningProgress = { lesson_id: string; completed_at: string | null };

export default async function CourseDetailPage({ params }: { params: Promise<{ offeringId: string }> }) {
    const [{ offeringId }, { supabase }, locale] = await Promise.all([params, requireStudent(), getLocale()]);
    const copy = messages[locale];
    const nav = [
        { label: copy.nav.home, href: "/", icon: GraduationCap },
        { label: copy.nav.courses, href: "/courses", icon: BookOpenCheck },
        { label: copy.nav.classes, href: "/classes", icon: GraduationCap },
        { label: copy.nav.profile, href: "/profile", icon: GraduationCap },
    ];

    const { data: offering, error } = await supabase
        .from("class_course_offerings")
        .select(
            "id, name, status, timezone, course_version_id, classes!inner(id, name), course_versions!inner(id, title, version_number, description)"
        )
        .eq("id", offeringId)
        .maybeSingle();
    if (error || !offering) notFound();

    const { data: lessonData } = await supabase
        .from("lessons")
        .select("id, course_version_id, slug, title, position, required, available_from")
        .eq("course_version_id", offering.course_version_id)
        .order("position");
    const lessons = (lessonData ?? []) as LessonMetadata[];
    const { data: accessData } = await supabase.rpc("get_offering_lesson_access", { p_offering_id: offeringId });
    const access = (accessData ?? []) as LessonAccess[];
    const { data: taskAccessData } = await supabase.rpc("get_offering_task_access", { p_offering_id: offeringId });
    const tasks = (taskAccessData ?? []) as TaskAccess[];
    const { data: progressData } = await supabase
        .from("learning_records")
        .select("lesson_id, completed_at")
        .eq("offering_id", offeringId);
    const progress = (progressData ?? []) as LearningProgress[];
    const completed = new Set(progress.filter((row) => row.completed_at).map((row) => row.lesson_id));
    const accessByLesson = new Map(access.map((row) => [row.lesson_id, row]));
    const version = one(offering.course_versions);
    const classInfo = one(offering.classes);

    return (
        <WorkspaceShell activeHref="/courses" items={nav} locale={locale} roleLabel={copy.role} workspace={copy.workspace}>
            <div className="flex flex-col gap-7">
                <a
                    className="inline-flex min-h-10 w-fit items-center gap-2 rounded-md pr-2 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    href="/courses">
                    <ArrowLeft aria-hidden="true" className="size-4" />
                    {copy.course.back}
                </a>
                <header className="flex flex-col gap-2 border-b border-border pb-6">
                    <p className="text-sm text-muted-foreground">{classInfo?.name ?? offering.name}</p>
                    <h1 className="text-2xl font-semibold">{version?.title ?? offering.name}</h1>
                    <p className="max-w-3xl text-sm leading-6 whitespace-pre-wrap text-muted-foreground">
                        {version?.description}
                    </p>
                    <p className="text-sm text-muted-foreground">
                        {copy.course.progress}: {lessons.length ? Math.round((completed.size / lessons.length) * 100) : 0}%
                    </p>
                </header>

                <section aria-labelledby="outline-heading">
                    <div className="mb-3 flex items-center gap-2">
                        <BookOpenCheck aria-hidden="true" className="size-4 text-muted-foreground" />
                        <h2 className="text-base font-semibold" id="outline-heading">
                            {copy.course.lessons}
                        </h2>
                    </div>
                    {lessons.length ? (
                        <ol className="divide-y divide-border border-y border-border">
                            {lessons.map((lesson) => {
                                const lessonAccess = accessByLesson.get(lesson.id);
                                const isOpen = Boolean(lessonAccess?.is_open);
                                const done = completed.has(lesson.id);
                                return (
                                    <li className="flex flex-wrap items-center justify-between gap-3 py-3.5" key={lesson.id}>
                                        <div className="flex min-w-0 items-start gap-3">
                                            <span className="grid size-7 shrink-0 place-items-center rounded-full border border-border text-xs text-muted-foreground tabular-nums">
                                                {lesson.position}
                                            </span>
                                            <div className="min-w-0">
                                                <p className="font-medium">{lesson.title}</p>
                                                <p className="mt-1 text-xs text-muted-foreground">
                                                    {lesson.required ? copy.course.required : copy.course.optional}
                                                </p>
                                                {done ? (
                                                    <p className="mt-1 text-xs font-medium text-primary">
                                                        {copy.course.completed}
                                                    </p>
                                                ) : null}
                                            </div>
                                        </div>
                                        {isOpen ? (
                                            <a
                                                className="inline-flex min-h-10 items-center gap-1.5 rounded-md px-3 text-sm font-semibold text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                                href={`/courses/${offeringId}/lessons/${lesson.slug}`}>
                                                {copy.course.openLesson}
                                                <ArrowRight aria-hidden="true" className="size-4" />
                                            </a>
                                        ) : (
                                            <span className="inline-flex min-h-10 items-center gap-1.5 rounded-md px-3 text-sm text-muted-foreground">
                                                <LockKeyhole aria-hidden="true" className="size-4" />
                                                {lessonAccess?.prerequisites_remaining ? copy.course.locked : copy.home.locked}
                                            </span>
                                        )}
                                    </li>
                                );
                            })}
                        </ol>
                    ) : (
                        <p className="border-y border-border py-4 text-sm text-muted-foreground">{copy.course.empty}</p>
                    )}
                </section>

                <section aria-labelledby="tasks-heading">
                    <div className="mb-3 flex items-center gap-2">
                        <NotebookPen aria-hidden="true" className="size-4 text-muted-foreground" />
                        <h2 className="text-base font-semibold" id="tasks-heading">
                            {copy.course.tasks}
                        </h2>
                    </div>
                    {tasks?.length ? (
                        <ul className="divide-y divide-border border-y border-border">
                            {tasks.map((task) => (
                                <li className="flex flex-wrap items-center justify-between gap-3 py-3.5" key={task.task_id}>
                                    <div>
                                        <p className="font-medium">{task.title}</p>
                                        <p className="mt-1 text-xs text-muted-foreground">
                                            {task.required ? copy.course.required : copy.course.optional}
                                        </p>
                                    </div>
                                    {task.is_open ? (
                                        <a
                                            className="inline-flex min-h-10 items-center gap-1.5 rounded-md px-3 text-sm font-semibold text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                            href={`/courses/${offeringId}/tasks/${task.slug}`}>
                                            {copy.course.openTask}
                                            <ArrowRight aria-hidden="true" className="size-4" />
                                        </a>
                                    ) : (
                                        <span className="inline-flex min-h-10 items-center gap-1.5 rounded-md px-3 text-sm text-muted-foreground">
                                            <LockKeyhole aria-hidden="true" className="size-4" />
                                            {copy.course.lockedTask}
                                        </span>
                                    )}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="border-y border-border py-4 text-sm text-muted-foreground">{copy.course.empty}</p>
                    )}
                </section>
            </div>
        </WorkspaceShell>
    );
}
