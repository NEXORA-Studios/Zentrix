import {
    ArrowLeft,
    ArrowRight,
    BookOpenCheck,
    CalendarClock,
    CircleUserRound,
    GraduationCap,
    LockKeyhole,
    NotebookPen,
    UsersRound,
} from "lucide-react";
import { notFound } from "next/navigation";
import { WorkspaceShell } from "@zentrix/app-shell";
import { getLocale } from "@/lib/i18n";
import { messages } from "@/lib/messages";
import { normalizeNotebook } from "@/lib/notebook";
import { requireStudent } from "@/lib/student-session";
import { isExecutionAvailable } from "@/lib/execution-gate";
import { MarkdownContent } from "@/components/markdown-content";
import { NotebookEditor } from "@/components/notebook-editor";

function one<T>(relation: T | T[] | null | undefined): T | null {
    if (Array.isArray(relation)) return relation[0] ?? null;
    return relation ?? null;
}

type TaskAccess = { task_id: string; is_open: boolean; opens_at: string | null; due_at: string | null };
type SubmissionRow = { id: string; status: string; created_at: string };
type TestRunRow = {
    id: string;
    submission_id: string;
    status: string;
    score: number | null;
    public_result: unknown;
    created_at: string;
};
type FeedbackRow = { id: string; submission_id: string; score: number; decision: string; feedback: string; created_at: string };

function formatDate(value: string, locale: string, timezone: string) {
    try {
        return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: timezone }).format(
            new Date(value)
        );
    } catch {
        return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(value));
    }
}

export default async function TaskPage({ params }: { params: Promise<{ offeringId: string; taskSlug: string }> }) {
    const [{ offeringId, taskSlug }, { supabase, profile }, locale] = await Promise.all([
        params,
        requireStudent(),
        getLocale(),
    ]);
    const copy = messages[locale];
    const nav = [
        { label: copy.nav.home, href: "/", icon: GraduationCap },
        { label: copy.nav.courses, href: "/courses", icon: BookOpenCheck },
        { label: copy.nav.classes, href: "/classes", icon: UsersRound },
        { label: copy.nav.profile, href: "/profile", icon: CircleUserRound },
    ];

    const { data: offering } = await supabase
        .from("class_course_offerings")
        .select("id, name, timezone, course_version_id, classes!inner(id, name), course_versions!inner(title)")
        .eq("id", offeringId)
        .maybeSingle();
    if (!offering) notFound();

    const { data: task } = await supabase
        .from("tasks")
        .select("id, course_version_id, slug, title, kind, required, position, available_from, due_at")
        .eq("course_version_id", offering.course_version_id)
        .eq("slug", taskSlug)
        .maybeSingle();
    if (!task) notFound();

    const { data: accessData } = await supabase.rpc("get_offering_task_access", { p_offering_id: offeringId });
    const access = ((accessData ?? []) as TaskAccess[]).find((row) => row.task_id === task.id);
    if (!access) notFound();

    const version = one(offering.course_versions);
    const classInfo = one(offering.classes);
    if (!access.is_open) {
        return (
            <WorkspaceShell activeHref="/courses" items={nav} locale={locale} roleLabel={copy.role} workspace={copy.workspace}>
                <div className="flex flex-col gap-6">
                    <a
                        className="inline-flex min-h-10 w-fit items-center gap-2 rounded-md pr-2 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        href={`/courses/${offeringId}`}>
                        <ArrowLeft aria-hidden="true" className="size-4" />
                        {copy.task.back}
                    </a>
                    <section aria-labelledby="task-locked" className="border-y border-border py-7">
                        <div className="flex items-start gap-3">
                            <LockKeyhole aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                            <div>
                                <p className="text-sm text-muted-foreground">
                                    {version?.title ?? offering.name} · {classInfo?.name ?? offering.name}
                                </p>
                                <h1 className="mt-1 text-xl font-semibold" id="task-locked">
                                    {task.title}
                                </h1>
                                <p className="mt-2 text-sm leading-6 text-muted-foreground">{copy.task.locked}</p>
                                {access.opens_at && new Date(access.opens_at) > new Date() ? (
                                    <p className="mt-2 text-sm text-muted-foreground">
                                        {copy.lesson.opensAt}: {formatDate(access.opens_at, locale, offering.timezone)}
                                    </p>
                                ) : null}
                            </div>
                        </div>
                    </section>
                </div>
            </WorkspaceShell>
        );
    }

    if (task.kind !== "notebook") notFound();
    const [{ data: taskContent }, { data: workspace }, { data: submissionsData }] = await Promise.all([
        supabase.rpc("get_task_content", { p_offering_id: offeringId, p_task_id: task.id }),
        supabase
            .from("notebook_workspaces")
            .select("document, revision, updated_at")
            .eq("student_id", profile.user_id)
            .eq("offering_id", offeringId)
            .eq("task_id", task.id)
            .maybeSingle(),
        supabase
            .from("submission_snapshots")
            .select("id, status, created_at")
            .eq("student_id", profile.user_id)
            .eq("offering_id", offeringId)
            .eq("task_id", task.id)
            .order("created_at", { ascending: false }),
    ]);
    const taskDetails = one(
        taskContent as
            | { instructions_markdown: string; notebook_template: unknown; environment_key: string }[]
            | { instructions_markdown: string; notebook_template: unknown; environment_key: string }
            | null
    );
    if (!taskDetails) {
        return (
            <WorkspaceShell activeHref="/courses" items={nav} locale={locale} roleLabel={copy.role} workspace={copy.workspace}>
                <p className="border-y border-destructive/40 py-4 text-sm text-destructive" role="alert">
                    {copy.task.unavailable}
                </p>
            </WorkspaceShell>
        );
    }

    const submissions = (submissionsData ?? []) as SubmissionRow[];
    const hasPendingSubmission = submissions.some(
        (submission) => submission.status === "queued" || submission.status === "running"
    );
    const executionAvailable = await isExecutionAvailable(taskDetails.environment_key);
    const submissionIds = submissions.map((item) => item.id);
    const [testData, feedbackData] = await Promise.all([
        submissionIds.length
            ? supabase
                  .from("test_runs")
                  .select("id, submission_id, status, score, public_result, created_at")
                  .in("submission_id", submissionIds)
                  .order("created_at", { ascending: false })
            : Promise.resolve({ data: [], error: null }),
        submissionIds.length
            ? supabase
                  .from("grade_feedback")
                  .select("id, submission_id, score, decision, feedback, created_at")
                  .in("submission_id", submissionIds)
                  .order("created_at", { ascending: false })
            : Promise.resolve({ data: [], error: null }),
    ]);
    const testRuns = (testData.data ?? []) as TestRunRow[];
    const feedback = (feedbackData.data ?? []) as FeedbackRow[];
    const notebook = normalizeNotebook(workspace?.document ?? taskDetails.notebook_template);
    const dueDate = access.due_at ? formatDate(access.due_at, locale, offering.timezone) : null;

    return (
        <WorkspaceShell activeHref="/courses" items={nav} locale={locale} roleLabel={copy.role} workspace={copy.workspace}>
            <div className="mx-auto flex w-full max-w-5xl flex-col gap-7">
                <a
                    className="inline-flex min-h-10 w-fit items-center gap-2 rounded-md pr-2 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    href={`/courses/${offeringId}`}>
                    <ArrowLeft aria-hidden="true" className="size-4" />
                    {copy.task.back}
                </a>
                <header className="flex flex-col gap-2 border-b border-border pb-5">
                    <p className="text-sm text-muted-foreground">
                        {version?.title ?? offering.name} · {classInfo?.name ?? offering.name}
                    </p>
                    <h1 className="text-2xl font-semibold">{task.title}</h1>
                    {dueDate ? (
                        <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                            <CalendarClock aria-hidden="true" className="size-4" />
                            {copy.home.due}: {dueDate}
                        </p>
                    ) : null}
                </header>
                <aside
                    className="rounded-md border border-border bg-muted px-4 py-3 text-sm leading-6 text-muted-foreground md:hidden"
                    role="note">
                    {copy.task.computerOnly}
                </aside>
                <section aria-labelledby="instructions-heading" className="hidden max-w-3xl md:block">
                    <h2 className="mb-3 text-base font-semibold" id="instructions-heading">
                        {copy.task.instructions}
                    </h2>
                    <MarkdownContent source={taskDetails.instructions_markdown} />
                </section>
                <div className="hidden md:block">
                    <NotebookEditor
                        copy={copy.task}
                        executionAvailable={executionAvailable}
                        hasPendingSubmission={hasPendingSubmission}
                        initialDocument={notebook}
                        initialRevision={workspace?.revision ?? 0}
                        offeringId={offeringId}
                        taskId={task.id}
                        taskSlug={task.slug}
                    />
                </div>
                <section aria-labelledby="submissions-heading" className="border-t border-border pt-6">
                    <h2 className="mb-3 text-base font-semibold" id="submissions-heading">
                        {copy.task.submissions}
                    </h2>
                    {submissions.length ? (
                        <ul className="divide-y divide-border border-y border-border">
                            {submissions.map((submission) => (
                                <li
                                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                                    key={submission.id}>
                                    <span>
                                        {copy.task.testStatus[submission.status as keyof typeof copy.task.testStatus] ??
                                            copy.common.unavailable}
                                    </span>
                                    <time className="text-xs text-muted-foreground">
                                        {formatDate(submission.created_at, locale, offering.timezone)}
                                    </time>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="border-y border-border py-4 text-sm text-muted-foreground">{copy.task.noSubmission}</p>
                    )}
                </section>
                <section aria-labelledby="tests-heading" className="border-t border-border pt-6">
                    <h2 className="mb-3 text-base font-semibold" id="tests-heading">
                        {copy.task.tests}
                    </h2>
                    {testRuns.length ? (
                        <ul className="divide-y divide-border border-y border-border">
                            {testRuns.map((run) => (
                                <li className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm" key={run.id}>
                                    <span>
                                        {copy.task.testStatus[run.status as keyof typeof copy.task.testStatus] ??
                                            copy.common.unavailable}
                                    </span>
                                    <span className="text-muted-foreground tabular-nums">
                                        {run.score === null ? "—" : `${run.score}%`}
                                    </span>
                                    <time className="text-xs text-muted-foreground">
                                        {formatDate(run.created_at, locale, offering.timezone)}
                                    </time>
                                    {run.public_result &&
                                    typeof run.public_result === "object" &&
                                    Object.keys(run.public_result as Record<string, unknown>).length ? (
                                        <pre
                                            className="max-h-48 w-full overflow-auto rounded-md bg-muted p-3 text-xs leading-5 whitespace-pre-wrap"
                                            aria-label={copy.task.testDetails}>
                                            {JSON.stringify(run.public_result, null, 2)}
                                        </pre>
                                    ) : null}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="border-y border-border py-4 text-sm text-muted-foreground">{copy.task.noTestResult}</p>
                    )}
                </section>
                <section aria-labelledby="feedback-heading" className="border-t border-border pt-6">
                    <h2 className="mb-3 text-base font-semibold" id="feedback-heading">
                        {copy.task.feedback}
                    </h2>
                    {feedback.length ? (
                        <ul className="divide-y divide-border border-y border-border">
                            {feedback.map((item) => (
                                <li className="py-4" key={item.id}>
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="font-medium">
                                            {item.decision === "passed"
                                                ? copy.task.feedbackDecision.passed
                                                : copy.task.feedbackDecision.needs_revision}
                                        </span>
                                        <span className="text-sm text-muted-foreground tabular-nums">{item.score}%</span>
                                    </div>
                                    {item.feedback ? (
                                        <p className="mt-2 text-sm leading-6 whitespace-pre-wrap">{item.feedback}</p>
                                    ) : null}
                                    <time className="mt-2 block text-xs text-muted-foreground">
                                        {formatDate(item.created_at, locale, offering.timezone)}
                                    </time>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="border-y border-border py-4 text-sm text-muted-foreground">{copy.task.noFeedback}</p>
                    )}
                </section>
            </div>
        </WorkspaceShell>
    );
}
