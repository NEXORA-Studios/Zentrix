import { ArrowLeft, BookOpenCheck, ChevronRight, GraduationCap, LayoutDashboard, Settings2, UsersRound } from "lucide-react";
import { notFound } from "next/navigation";
import { WorkspaceShell } from "@zentrix/app-shell";
import { CourseStatusForm, OfferingStatusForm, ReviewCourseForm } from "@/components/course-actions";
import { getLocale } from "@/lib/i18n";
import { getMessages } from "@/lib/messages";
import { requireAdmin } from "@/lib/admin-session";

export default async function AdminCourseReviewPage({ params }: { params: Promise<{ versionId: string }> }) {
    const [{ versionId }, { admin, profile }, locale] = await Promise.all([params, requireAdmin(), getLocale()]);
    const copy = getMessages(locale);
    const nav = [
        { label: copy.nav.overview, href: "/", icon: LayoutDashboard },
        { label: copy.nav.users, href: "/users", icon: UsersRound },
        { label: copy.nav.courses, href: "/courses", icon: BookOpenCheck },
        { label: copy.nav.runtime, href: "/runtime", icon: GraduationCap },
        { label: copy.nav.settings, href: "/settings", icon: Settings2 },
    ];
    const { data: version, error } = await admin
        .from("course_versions")
        .select("id, course_id, version_number, status, title, description, created_by, created_at")
        .eq("id", versionId)
        .maybeSingle();
    if (error || !version) notFound();
    const { data: course } = await admin
        .from("courses")
        .select("id, slug, title, summary, status")
        .eq("id", version.course_id)
        .maybeSingle();
    if (!course) notFound();

    const { error: auditError } = await admin.from("audit_events").insert({
        actor_id: profile.user_id,
        action: version.status === "in_review" ? "admin_review_content_accessed" : "admin_course_content_accessed",
        object_type: "course_version",
        object_id: version.id,
        result: "success",
        details: { course_id: course.id, status: version.status },
    });
    if (auditError) {
        return (
            <WorkspaceShell activeHref="/courses" items={nav} locale={locale} roleLabel={copy.role} workspace={copy.workspace}>
                <p className="border-y border-destructive/40 py-4 text-sm text-destructive" role="alert">
                    {copy.common.error}
                </p>
            </WorkspaceShell>
        );
    }

    const [{ data: lessonsData }, { data: tasksData }, { data: editorsData }, { data: offeringData }, { data: reviewHistory }] =
        await Promise.all([
            admin
                .from("lessons")
                .select("id, slug, title, content_markdown, position, required, available_from")
                .eq("course_version_id", version.id)
                .order("position"),
            admin
                .from("tasks")
                .select(
                    "id, slug, title, instructions_markdown, position, required, environment_key, available_from, due_at, test_config, grading_rubric"
                )
                .eq("course_version_id", version.id)
                .order("position"),
            admin.from("course_editors").select("teacher_id, is_owner").eq("course_id", course.id),
            admin
                .from("class_course_offerings")
                .select("id, name, status, classes!inner(name)")
                .eq("course_version_id", version.id),
            admin
                .from("course_review_events")
                .select("action, reason, created_at")
                .eq("version_id", version.id)
                .order("created_at", { ascending: false })
                .limit(10),
        ]);
    const lessons = lessonsData ?? [];
    const lessonIds = lessons.map((lesson) => lesson.id);
    const { data: checksData } = lessonIds.length
        ? await admin.from("lesson_checks").select("id, lesson_id, title, passing_score").in("lesson_id", lessonIds)
        : { data: [] };
    const checks = checksData ?? [];
    const checkIds = checks.map((check) => check.id);
    const { data: questionData } = checkIds.length
        ? await admin
              .from("assessment_questions")
              .select("id, check_id, kind, prompt_markdown, points, correct_answer, test_config")
              .in("check_id", checkIds)
        : { data: [] };
    const questions = questionData ?? [];
    const teacherIds = [...new Set((editorsData ?? []).map((editor) => editor.teacher_id))];
    const { data: teachersData } = teacherIds.length
        ? await admin.from("profiles").select("user_id, username, display_name").in("user_id", teacherIds)
        : { data: [] };
    const teachers = new Map((teachersData ?? []).map((teacher) => [teacher.user_id, teacher.display_name]));
    const checkByLesson = new Map(checks.map((check) => [check.lesson_id, check]));
    const questionsByCheck = new Map<string, typeof questions>();
    for (const question of questions)
        questionsByCheck.set(question.check_id, [...(questionsByCheck.get(question.check_id) ?? []), question]);

    return (
        <WorkspaceShell activeHref="/courses" items={nav} locale={locale} roleLabel={copy.role} workspace={copy.workspace}>
            <div className="flex flex-col gap-7">
                <a
                    className="inline-flex min-h-10 w-fit items-center gap-2 rounded-md pr-2 text-sm font-medium text-muted-foreground hover:text-foreground"
                    href="/courses">
                    <ArrowLeft aria-hidden="true" className="size-4" />
                    {copy.common.back}
                </a>
                <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
                    <div className="min-w-0">
                        <p className="text-sm text-muted-foreground">
                            {course.slug} · v{version.version_number}
                        </p>
                        <h1 className="mt-1 text-2xl font-semibold">{version.title}</h1>
                        <p className="mt-2 text-sm text-muted-foreground">
                            {course.title} · {copy.courses.owner}:{" "}
                            {(teachersData ?? []).find((teacher) => teacher.user_id === version.created_by)?.display_name ??
                                "—"}
                        </p>
                        <p className="mt-2 max-w-3xl text-sm leading-6 whitespace-pre-wrap text-muted-foreground">
                            {version.description}
                        </p>
                    </div>
                    <span
                        className={`z-state z-state-${version.status === "published" ? "good" : version.status === "in_review" ? "warning" : "muted"}`}>
                        {copy.common[version.status as keyof typeof copy.common] ?? version.status}
                    </span>
                </header>

                {version.status === "in_review" ? (
                    <section aria-labelledby="review-heading" className="border-y border-border py-4">
                        <h2 className="mb-2 text-base font-semibold" id="review-heading">
                            {copy.courses.reviewQueue}
                        </h2>
                        <p className="text-sm leading-6 text-muted-foreground">{copy.courses.contentAudit}</p>
                        <ReviewCourseForm copy={copy} versionId={version.id} />
                    </section>
                ) : null}
                <div className="grid gap-8 xl:grid-cols-2">
                    <section aria-labelledby="lesson-review">
                        <h2 className="mb-3 text-base font-semibold" id="lesson-review">
                            {copy.courses.lessons}
                        </h2>
                        <div className="divide-y divide-border border-y border-border">
                            {lessons.map((lesson) => {
                                const check = checkByLesson.get(lesson.id);
                                const checkQuestions = check ? (questionsByCheck.get(check.id) ?? []) : [];
                                return (
                                    <details className="py-3" key={lesson.id}>
                                        <summary className="flex min-h-10 cursor-pointer items-center justify-between gap-3 font-medium">
                                            <span>
                                                {lesson.position}. {lesson.title}
                                            </span>
                                            <span className="text-xs text-muted-foreground">
                                                {lesson.required ? copy.courses.required : copy.courses.optional}
                                            </span>
                                        </summary>
                                        <div className="mt-3 flex flex-col gap-4">
                                            <pre className="max-h-96 overflow-auto rounded-md border border-border bg-card p-4 font-mono text-xs leading-5 whitespace-pre-wrap">
                                                {lesson.content_markdown}
                                            </pre>
                                            {check ? (
                                                <div className="border-t border-border pt-3">
                                                    <h3 className="text-sm font-semibold">
                                                        {check.title} · {check.passing_score}%
                                                    </h3>
                                                    {checkQuestions.map((question) => (
                                                        <div
                                                            className="mt-2 rounded-md border border-border p-3"
                                                            key={question.id}>
                                                            <p className="text-sm font-medium">
                                                                {question.kind}: {question.prompt_markdown}
                                                            </p>
                                                            <p className="mt-1 text-xs text-muted-foreground">
                                                                {copy.courses.version} · {question.points}
                                                            </p>
                                                            {question.test_config ? (
                                                                <pre className="mt-2 overflow-x-auto rounded bg-muted p-2 text-xs">
                                                                    {JSON.stringify(question.test_config, null, 2)}
                                                                </pre>
                                                            ) : null}
                                                            {question.correct_answer ? (
                                                                <p className="mt-2 text-xs">
                                                                    {locale === "en" ? "Answer key" : "答案"}:{" "}
                                                                    {JSON.stringify(question.correct_answer)}
                                                                </p>
                                                            ) : null}
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : null}
                                        </div>
                                    </details>
                                );
                            })}
                        </div>
                    </section>
                    <section aria-labelledby="task-review">
                        <h2 className="mb-3 text-base font-semibold" id="task-review">
                            {locale === "en" ? "Practice tasks" : "实训任务"}
                        </h2>
                        <div className="divide-y divide-border border-y border-border">
                            {(tasksData ?? []).map((task) => (
                                <details className="py-3" key={task.id}>
                                    <summary className="flex min-h-10 cursor-pointer items-center justify-between gap-3 font-medium">
                                        <span>
                                            {task.position}. {task.title}
                                        </span>
                                        <span className="text-xs text-muted-foreground">{task.environment_key}</span>
                                    </summary>
                                    <div className="mt-3 flex flex-col gap-3">
                                        <pre className="max-h-72 overflow-auto rounded-md border border-border bg-card p-4 font-mono text-xs leading-5 whitespace-pre-wrap">
                                            {task.instructions_markdown}
                                        </pre>
                                        <div>
                                            <h3 className="mb-2 text-sm font-semibold">
                                                {locale === "en" ? "Automated test configuration" : "自动测试配置"}
                                            </h3>
                                            <pre className="max-h-80 overflow-auto rounded-md border border-border bg-muted p-3 text-xs leading-5">
                                                {JSON.stringify(task.test_config, null, 2)}
                                            </pre>
                                        </div>
                                        <div>
                                            <h3 className="mb-2 text-sm font-semibold">
                                                {locale === "en" ? "Grading rubric" : "评分量规"}
                                            </h3>
                                            <pre className="rounded-md border border-border bg-muted p-3 text-xs leading-5">
                                                {JSON.stringify(task.grading_rubric, null, 2)}
                                            </pre>
                                        </div>
                                    </div>
                                </details>
                            ))}
                        </div>
                    </section>
                </div>

                <section aria-labelledby="review-history" className="border-t border-border pt-5">
                    <h2 className="mb-2 text-sm font-semibold" id="review-history">
                        {copy.settings.audit}
                    </h2>
                    {reviewHistory?.length ? (
                        <ul className="divide-y divide-border border-y border-border">
                            {reviewHistory.map((event, index) => (
                                <li className="flex flex-wrap gap-3 py-2 text-sm" key={`${event.created_at}-${index}`}>
                                    <span>{event.action}</span>
                                    {event.reason ? <span className="text-muted-foreground">{event.reason}</span> : null}
                                    <time className="ml-auto text-xs text-muted-foreground">
                                        {new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(
                                            new Date(event.created_at)
                                        )}
                                    </time>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-sm text-muted-foreground">{copy.settings.noAudit}</p>
                    )}
                </section>
                {version.status === "published" || version.status === "withdrawn" ? (
                    <CourseStatusForm copy={copy} courseId={course.id} currentStatus={course.status} />
                ) : null}
                {(offeringData ?? []).length ? (
                    <section aria-labelledby="course-offerings" className="border-t border-border pt-5">
                        <h2 className="mb-3 text-base font-semibold" id="course-offerings">
                            {copy.courses.offerings}
                        </h2>
                        {(offeringData ?? []).map((offering) => {
                            const classInfo = Array.isArray(offering.classes) ? offering.classes[0] : offering.classes;
                            return (
                                <div
                                    className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-3"
                                    key={offering.id}>
                                    <span className="flex items-center gap-2 text-sm">
                                        <GraduationCap aria-hidden="true" className="size-4 text-muted-foreground" />
                                        {classInfo?.name} · {offering.name}
                                    </span>
                                    <OfferingStatusForm copy={copy} currentStatus={offering.status} offeringId={offering.id} />
                                </div>
                            );
                        })}
                    </section>
                ) : null}
            </div>
        </WorkspaceShell>
    );
}
