import { randomUUID } from "node:crypto";
import type {
    LessonCheckQuestionResult,
    LessonCheckResult,
    LessonCheckRunRequestResult,
    LessonCheckRunStatus,
    NotebookDocument,
    RunOutput,
    RunRequestResult,
    RunStatus,
    SaveNotebookResult,
    StudentClassList,
    StudentCourseDetail,
    StudentCourseList,
    StudentCourseSummary,
    StudentFeedbackSummary,
    StudentLessonDetail,
    StudentOverview,
    StudentTaskDetail,
    StudentTaskSummary,
    SubmitNotebookResult,
} from "@zentrix/package-api_client/types";
import { isExecutionAvailable } from "../execution-gate";
import { learningWorkspace, studentWriteAccess, type LearningClassScope } from "./student-scope";
import { asRows, errors, mapDbError, num, one, optionalNum, record, uuid } from "../http";
import { normalizeNotebook, persistNotebook } from "../notebook";
import type { AuthedContext } from "../router";

interface ClassRef {
    id: string;
    name: string;
}
interface VersionRef {
    id: string;
    title: string;
    version_number: number;
    description?: string;
}
interface OfferingRow {
    id: string;
    name: string;
    class_id: string;
    course_version_id: string;
    status: string;
    timezone: string;
    classes: ClassRef | ClassRef[];
    course_versions: VersionRef | VersionRef[];
}
interface LessonRow {
    id: string;
    course_version_id: string;
    slug: string;
    title: string;
    position: number;
    required: boolean;
}
interface RecordRow {
    offering_id: string;
    lesson_id: string;
    completed_at: string | null;
}
interface TaskRow {
    id: string;
    course_version_id: string;
    slug: string;
    title: string;
    kind?: string;
    required: boolean;
    position?: number;
    available_from: string | null;
    due_at: string | null;
}
interface LessonAccessRow {
    lesson_id: string;
    is_open: boolean;
    opens_at: string | null;
    prerequisites_remaining: number;
}
interface TaskAccessRow {
    task_id: string;
    is_open: boolean;
    opens_at: string | null;
    due_at: string | null;
}
interface SubmissionRow {
    id: string;
    status: string;
    created_at: string;
}
interface TestRunRow {
    id: string;
    submission_id: string;
    status: string;
    score: number | null;
    public_result: unknown;
    created_at: string;
}
interface FeedbackRow {
    id: string;
    submission_id: string;
    score: number;
    decision: string;
    feedback: string;
    created_at: string;
}

const OFFERING_SELECT =
    "id, name, class_id, course_version_id, status, timezone, classes!inner(id, name), course_versions!inner(id, title, version_number)";
const DETAIL_OFFERING_SELECT =
    "id, name, class_id, course_version_id, status, timezone, classes!inner(id, name), course_versions!inner(id, title, version_number, description)";

function progressOf(completed: number, total: number): number {
    return total ? Math.round((completed / total) * 100) : 0;
}

type StudentClass = LearningClassScope & { name: string; timezone: string; status: string };

function selectedWorkspace(ctx: AuthedContext) {
    if (ctx.workspace !== undefined) return ctx.workspace;
    const values = ctx.url.searchParams.getAll("workspace");
    if (!values.length) return undefined;
    if (values.length !== 1 || !values[0]) throw errors.invalid("Invalid workspace");
    const id = values[0];
    if (id === "personal") return id;
    if (!id.startsWith("org:")) throw errors.invalid("Invalid student workspace");
    return `org:${uuid(id.slice(4), "workspace").toLowerCase()}`;
}

// RLS may also grant teacher visibility. Always require this student's own current enrollment.
async function studentClasses(ctx: AuthedContext, workspace: string | undefined, classId?: string) {
    const { supabase, profile } = ctx.principal;
    if (!profile.roles.includes("student")) throw errors.forbidden();
    const query = supabase
        .from("class_memberships")
        .select("assigned_at, classes!inner(id, name, timezone, status, workspace_type, personal_owner_id, organization_id)")
        .eq("student_id", profile.user_id)
        .is("removed_at", null);
    if (classId) query.eq("class_id", classId);
    if (workspace === "personal") query.in("classes.workspace_type", ["personal", "legacy"]);
    else if (workspace) query.eq("classes.organization_id", workspace.slice(4));
    const { data, error } = await query.order("assigned_at", { ascending: false });
    if (error) throw mapDbError(error);
    const rows = asRows<{ assigned_at: string; classes: StudentClass | StudentClass[] }>(data).flatMap((row) => {
        const info = one(row.classes);
        const id = info && learningWorkspace(info);
        return info && id && (!classId || info.id === classId) && (!workspace || id === workspace)
            ? [{ info, assignedAt: row.assigned_at }]
            : [];
    });
    const organizationIds = [...new Set(rows.flatMap((row) => row.info.organization_id ?? []))];
    const active = new Set<string>();
    for (let offset = 0; offset < organizationIds.length; offset += 100) {
        const { data, error } = await ctx.principal
            .admin()
            .from("organization_members")
            .select("organization_id")
            .eq("user_id", profile.user_id)
            .is("removed_at", null)
            .in("organization_id", organizationIds.slice(offset, offset + 100));
        if (error) throw mapDbError(error);
        for (const row of data) active.add(row.organization_id);
    }
    const allowed = rows.filter(({ info }) => info.organization_id === null || active.has(info.organization_id));
    if (!classId && workspace && workspace !== "personal" && !allowed.length) throw errors.forbidden();
    return allowed;
}

async function enrolledOffering(ctx: AuthedContext, offeringId: string) {
    const id = selectedWorkspace(ctx);
    const { data, error } = await ctx.principal.supabase
        .from("class_course_offerings")
        .select(DETAIL_OFFERING_SELECT)
        .eq("id", offeringId)
        .maybeSingle();
    if (error) throw mapDbError(error);
    const offering = data as OfferingRow | null;
    if (!offering) throw errors.notFound("Course not found");
    const [enrollment] = await studentClasses(ctx, id, offering.class_id);
    if (!enrollment) throw errors.notFound("Course not found");
    return { offering, info: enrollment.info };
}

async function authorizedOffering(ctx: AuthedContext, offeringId: string, write = false) {
    const { offering, info } = await enrolledOffering(ctx, offeringId);
    const { profile, admin } = ctx.principal;
    const readOnly = !(await studentWriteAccess(admin(), profile)(info));
    if (write && readOnly) throw errors.forbidden("当前课程为只读模式");
    return { offering, readOnly };
}

type ListedOffering = OfferingRow & { readOnly: boolean };

async function loadOfferings(ctx: AuthedContext): Promise<ListedOffering[]> {
    const classes = await studentClasses(ctx, selectedWorkspace(ctx));
    if (!classes.length) return [];
    const { data, error } = await ctx.principal.supabase
        .from("class_course_offerings")
        .select(OFFERING_SELECT)
        .in(
            "class_id",
            classes.map(({ info }) => info.id)
        )
        .order("started_at", { ascending: false });
    if (error) throw mapDbError(error);
    const byId = new Map(classes.map(({ info }) => [info.id, info]));
    const offerings = asRows<OfferingRow>(data).filter((offering) => byId.has(offering.class_id));
    const { admin, profile } = ctx.principal;
    const canWrite = studentWriteAccess(admin(), profile);
    const writableByClass = new Map<string, boolean>();
    for (const classId of new Set(offerings.map((offering) => offering.class_id))) {
        const info = byId.get(classId);
        if (info) writableByClass.set(classId, await canWrite(info));
    }
    return offerings.map((offering) => ({ ...offering, readOnly: writableByClass.get(offering.class_id) !== true }));
}

function summarizeCourses({
    offerings,
    lessons,
    records,
}: {
    offerings: ListedOffering[];
    lessons: LessonRow[];
    records: RecordRow[];
}): StudentCourseSummary[] {
    const completed = new Set(
        records.filter((record) => record.completed_at).map((row) => `${row.offering_id}:${row.lesson_id}`)
    );
    return offerings.map((offering) => {
        const version = one(offering.course_versions);
        const classInfo = one(offering.classes);
        const required = lessons.filter((lesson) => lesson.course_version_id === offering.course_version_id && lesson.required);
        const done = required.filter((lesson) => completed.has(`${offering.id}:${lesson.id}`)).length;
        return {
            offeringId: offering.id,
            offeringName: offering.name,
            classId: offering.class_id,
            className: classInfo?.name ?? offering.name,
            versionId: offering.course_version_id,
            versionTitle: version?.title ?? offering.name,
            versionNumber: version?.version_number ?? 0,
            timezone: offering.timezone,
            offeringStatus: offering.status,
            readOnly: offering.readOnly,
            requiredLessons: required.length,
            completedLessons: done,
            progress: progressOf(done, required.length),
        };
    });
}

/* ---------------------------------------------------------------- 读接口 */

export async function overview(ctx: AuthedContext): Promise<StudentOverview> {
    const { supabase, profile } = ctx.principal;
    const offerings = await loadOfferings(ctx);
    const offeringIds = offerings.map((offering) => offering.id);
    const versionIds = [...new Set(offerings.map((offering) => offering.course_version_id))];

    const [lessonResult, recordResult, taskResult, feedbackResult] = await Promise.all([
        versionIds.length
            ? supabase
                  .from("lessons")
                  .select("id, course_version_id, slug, title, position, required")
                  .in("course_version_id", versionIds)
                  .order("position")
            : Promise.resolve({ data: [] as LessonRow[], error: null }),
        offeringIds.length
            ? supabase
                  .from("learning_records")
                  .select("offering_id, lesson_id, completed_at")
                  .eq("student_id", profile.user_id)
                  .in("offering_id", offeringIds)
            : Promise.resolve({ data: [] as RecordRow[], error: null }),
        versionIds.length
            ? supabase
                  .from("tasks")
                  .select("id, course_version_id, slug, title, required, available_from, due_at")
                  .in("course_version_id", versionIds)
                  .order("due_at", { ascending: true })
            : Promise.resolve({ data: [] as TaskRow[], error: null }),
        offeringIds.length
            ? supabase
                  .from("grade_feedback")
                  .select("id, score, decision, feedback, created_at, submission_snapshots!inner(task_id, offering_id)")
                  .eq("submission_snapshots.student_id", profile.user_id)
                  .in("submission_snapshots.offering_id", offeringIds)
                  .order("created_at", { ascending: false })
                  .limit(3)
            : Promise.resolve({ data: [] }),
    ]);

    const lessons = asRows<LessonRow>(lessonResult.data);
    const records = asRows<RecordRow>(recordResult.data);
    const tasks = asRows<TaskRow>(taskResult.data);
    const courses = summarizeCourses({ offerings, lessons, records });

    const activeByVersion = new Map(
        offerings.filter((offering) => offering.status === "active").map((offering) => [offering.course_version_id, offering])
    );
    const now = Date.now();
    const upcomingTasks: StudentTaskSummary[] = tasks
        .map((task) => ({ task, offering: activeByVersion.get(task.course_version_id) }))
        .filter((item): item is { task: TaskRow; offering: ListedOffering } => Boolean(item.offering))
        .filter(({ task }) => !task.available_from || new Date(task.available_from).getTime() <= now)
        .filter(({ task }) => !task.due_at || new Date(task.due_at).getTime() > now)
        .slice(0, 5)
        .map(({ task, offering }) => ({
            taskId: task.id,
            taskSlug: task.slug,
            title: task.title,
            required: task.required,
            offeringId: offering.id,
            offeringName: offering.name,
            timezone: offering.timezone,
            availableFrom: task.available_from,
            dueAt: task.due_at,
        }));

    const feedbackRows = asRows<FeedbackRow & { submission_snapshots: unknown }>(feedbackResult.data);
    const taskIds = [
        ...new Set(
            feedbackRows
                .map((row) => one(row.submission_snapshots as { task_id?: string } | { task_id?: string }[] | null)?.task_id)
                .filter((value): value is string => Boolean(value))
        ),
    ];
    const [taskTitleResult, offeringNameResult] = await Promise.all([
        taskIds.length
            ? supabase.from("tasks").select("id, slug, title").in("id", taskIds)
            : Promise.resolve({ data: [] as { id: string; slug: string; title: string }[], error: null }),
        offeringIds.length
            ? supabase.from("class_course_offerings").select("id, name").in("id", offeringIds)
            : Promise.resolve({ data: [] as { id: string; name: string }[], error: null }),
    ]);
    const taskIndex = new Map(
        asRows<{ id: string; slug: string; title: string }>(taskTitleResult.data).map((task) => [task.id, task])
    );
    const offeringIndex = new Map(
        asRows<{ id: string; name: string }>(offeringNameResult.data).map((row) => [row.id, row.name])
    );

    const feedback: StudentFeedbackSummary[] = feedbackRows.flatMap((row) => {
        const submission = one(row.submission_snapshots as { task_id?: string; offering_id?: string } | null);
        const task = submission?.task_id ? taskIndex.get(submission.task_id) : undefined;
        if (!task || !submission?.offering_id || !offeringIndex.has(submission.offering_id)) return [];
        return [
            {
                id: row.id,
                score: row.score,
                decision: row.decision,
                feedback: row.feedback,
                createdAt: row.created_at,
                offeringId: submission.offering_id,
                offeringName: offeringIndex.get(submission.offering_id) ?? "",
                taskSlug: task.slug,
                taskTitle: task.title,
            },
        ];
    });

    return { courses, upcomingTasks, feedback };
}

export async function courses(ctx: AuthedContext): Promise<StudentCourseList> {
    const { supabase, profile } = ctx.principal;
    const offerings = await loadOfferings(ctx);
    const offeringIds = offerings.map((offering) => offering.id);
    const versionIds = [...new Set(offerings.map((offering) => offering.course_version_id))];

    const [lessonResult, recordResult] = await Promise.all([
        versionIds.length
            ? supabase
                  .from("lessons")
                  .select("id, course_version_id, slug, title, position, required")
                  .in("course_version_id", versionIds)
            : Promise.resolve({ data: [] as LessonRow[], error: null }),
        offeringIds.length
            ? supabase
                  .from("learning_records")
                  .select("offering_id, lesson_id, completed_at")
                  .eq("student_id", profile.user_id)
                  .in("offering_id", offeringIds)
            : Promise.resolve({ data: [] as RecordRow[], error: null }),
    ]);

    return {
        courses: summarizeCourses({
            offerings,
            lessons: asRows<LessonRow>(lessonResult.data),
            records: asRows<RecordRow>(recordResult.data),
        }),
    };
}

export async function course(ctx: AuthedContext): Promise<StudentCourseDetail> {
    const offeringId = uuid(ctx.params.offeringId, "offeringId");
    const { supabase, profile } = ctx.principal;

    const { offering, readOnly } = await authorizedOffering(ctx, offeringId);

    const [{ data: lessonData }, { data: lessonAccess }, { data: taskAccess }, { data: recordData }] = await Promise.all([
        supabase
            .from("lessons")
            .select("id, course_version_id, slug, title, position, required")
            .eq("course_version_id", offering.course_version_id)
            .order("position"),
        supabase.rpc("get_offering_lesson_access", { p_offering_id: offeringId }),
        supabase.rpc("get_offering_task_access", { p_offering_id: offeringId }),
        supabase
            .from("learning_records")
            .select("offering_id, lesson_id, completed_at")
            .eq("student_id", profile.user_id)
            .eq("offering_id", offeringId),
    ]);

    const lessons = asRows<LessonRow>(lessonData);
    const completed = new Set(
        asRows<RecordRow>(recordData)
            .filter((row) => row.completed_at)
            .map((row) => row.lesson_id)
    );
    const accessByLesson = new Map(asRows<LessonAccessRow>(lessonAccess).map((row) => [row.lesson_id, row]));
    const version = one(offering.course_versions);
    const classInfo = one(offering.classes);

    return {
        offeringId: offering.id,
        offeringName: offering.name,
        className: classInfo?.name ?? offering.name,
        timezone: offering.timezone,
        versionTitle: version?.title ?? offering.name,
        versionDescription: version?.description ?? "",
        versionNumber: version?.version_number ?? 0,
        readOnly,
        progress: progressOf(completed.size, lessons.length),
        lessons: lessons.map((lesson) => {
            const access = accessByLesson.get(lesson.id);
            return {
                lessonId: lesson.id,
                slug: lesson.slug,
                title: lesson.title,
                position: lesson.position,
                required: lesson.required,
                isOpen: Boolean(access?.is_open),
                opensAt: access?.opens_at ?? null,
                prerequisitesRemaining: access?.prerequisites_remaining ?? 0,
                completed: completed.has(lesson.id),
            };
        }),
        tasks: asRows<TaskAccessRow & { task_id: string; slug: string; title: string; required: boolean }>(taskAccess).map(
            (task) => ({
                taskId: task.task_id,
                slug: task.slug,
                title: task.title,
                required: task.required,
                isOpen: task.is_open,
                opensAt: task.opens_at,
                dueAt: task.due_at,
            })
        ),
    };
}

/** 与 private.lesson_check_environment_key 保持一致的环境解析与闸门检查。 */
function requiresHiddenPytestIsolation(value: unknown): boolean {
    if (!value || typeof value !== "object") return false;
    const config = value as { mode?: unknown; tests?: unknown };
    if (config.mode !== "pytest" || !Array.isArray(config.tests)) return false;
    return config.tests.some(
        (test) => Boolean(test) && typeof test === "object" && (test as { visibility?: unknown }).visibility === "hidden"
    );
}

async function isCheckExecutionAvailable(
    ctx: AuthedContext,
    versionId: string,
    hiddenPytestRequired: boolean
): Promise<boolean> {
    try {
        const admin = ctx.principal.admin();
        const { data: taskRow } = await admin
            .from("tasks")
            .select("environment_key")
            .eq("course_version_id", versionId)
            .not("environment_key", "is", null)
            .order("position", { ascending: true })
            .order("created_at", { ascending: true })
            .limit(1)
            .maybeSingle();
        let environmentKey = (taskRow as { environment_key?: string | null } | null)?.environment_key ?? null;
        if (!environmentKey) {
            const { data: environmentRow } = await admin
                .from("managed_environments")
                .select("environment_key")
                .eq("status", "active")
                .order("created_at", { ascending: false })
                .order("environment_key", { ascending: true })
                .limit(1)
                .maybeSingle();
            environmentKey = (environmentRow as { environment_key?: string } | null)?.environment_key ?? null;
        }
        if (!environmentKey || !(await isExecutionAvailable(admin, environmentKey))) return false;
        if (!hiddenPytestRequired) return true;

        const heartbeatAfter = new Date(Date.now() - 90_000).toISOString();
        const attestedAfter = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const { data: nodeData } = await admin
            .from("execution_nodes")
            .select("node_key")
            .eq("status", "healthy")
            .eq("security_attested", true)
            .eq("hidden_test_isolation_verified", true)
            .gte("last_heartbeat_at", heartbeatAfter)
            .gte("last_security_check_at", attestedAfter)
            .limit(1);
        return (nodeData ?? []).length > 0;
    } catch {
        return false;
    }
}

export async function lesson(ctx: AuthedContext): Promise<StudentLessonDetail> {
    const offeringId = uuid(ctx.params.offeringId, "offeringId");
    const lessonSlug = ctx.params.lessonSlug ?? "";
    const { supabase, profile } = ctx.principal;

    const { offering, readOnly } = await authorizedOffering(ctx, offeringId);

    const { data: lessonData } = await supabase
        .from("lessons")
        .select("id, course_version_id, slug, title, position, required")
        .eq("course_version_id", offering.course_version_id)
        .eq("slug", lessonSlug)
        .maybeSingle();
    const lessonRow = lessonData as LessonRow | null;
    if (!lessonRow) throw errors.notFound("Lesson not found");

    const [{ data: accessData }, { data: progressData }] = await Promise.all([
        supabase.rpc("get_offering_lesson_access", { p_offering_id: offeringId }),
        supabase
            .from("learning_records")
            .select("completed_at")
            .eq("student_id", profile.user_id)
            .eq("offering_id", offeringId)
            .eq("lesson_id", lessonRow.id)
            .maybeSingle(),
    ]);
    const access = asRows<LessonAccessRow>(accessData).find((row) => row.lesson_id === lessonRow.id);
    if (!access) throw errors.notFound("Lesson not available");

    const version = one(offering.course_versions);
    const classInfo = one(offering.classes);
    const base = {
        offeringId,
        offeringName: offering.name,
        className: classInfo?.name ?? offering.name,
        courseTitle: version?.title ?? offering.name,
        timezone: offering.timezone,
        lesson: {
            id: lessonRow.id,
            slug: lessonRow.slug,
            title: lessonRow.title,
            position: lessonRow.position,
            required: lessonRow.required,
        },
        readOnly,
        isOpen: access.is_open,
        opensAt: access.opens_at,
        prerequisitesRemaining: access.prerequisites_remaining,
        completedAt: (progressData as { completed_at: string | null } | null)?.completed_at ?? null,
    };

    if (!access.is_open) {
        return { ...base, contentMarkdown: "", files: [], check: null };
    }

    const [{ data: content }, { data: checkData }] = await Promise.all([
        supabase.rpc("get_lesson_content", { p_offering_id: offeringId, p_lesson_id: lessonRow.id }),
        supabase.from("lesson_checks").select("id, title, passing_score").eq("lesson_id", lessonRow.id).maybeSingle(),
    ]);
    const contentRow = one(content as { content_markdown?: string } | { content_markdown?: string }[] | null);
    if (!contentRow) throw errors.unavailable("Lesson content is not available");

    const check = checkData as { id: string; title: string; passing_score: number } | null;
    // test_config carries hidden assertions and is not granted to authenticated.
    // Read it with the service client only to decide whether the runner can grade
    // this check; the DTO below never includes it.
    const { data: questionData, error: questionError } = check
        ? await ctx.principal
              .admin()
              .from("assessment_questions")
              .select("id, kind, prompt_markdown, options, points, position, test_config")
              .eq("check_id", check.id)
              .order("position")
        : { data: [], error: null };
    if (questionError) throw mapDbError(questionError);
    const questions = asRows<{
        id: string;
        kind: string;
        prompt_markdown: string;
        options: { id: string; label: string }[];
        points: number;
        position: number;
        test_config: unknown;
    }>(questionData);
    const pythonQuestions = questions.filter((question) => question.kind === "python");
    const hasProgrammingQuestion = pythonQuestions.length > 0;
    const executionAvailable = hasProgrammingQuestion
        ? await isCheckExecutionAvailable(
              ctx,
              offering.course_version_id,
              pythonQuestions.some((question) => requiresHiddenPytestIsolation(question.test_config))
          )
        : true;

    const folder = `course/${lessonRow.course_version_id}/lesson/${lessonRow.id}`;
    const { data: assetEntries } = await supabase.storage.from("course-content").list(folder, {
        limit: 100,
        sortBy: { column: "name", order: "asc" },
    });
    const files = (
        await Promise.all(
            (assetEntries ?? [])
                .filter((file) => file.id)
                .map(async (file) => {
                    const { data, error } = await supabase.storage
                        .from("course-content")
                        .createSignedUrl(`${folder}/${file.name}`, 60);
                    return error || !data?.signedUrl ? null : { name: file.name, url: data.signedUrl };
                })
        )
    ).filter((file): file is { name: string; url: string } => file !== null);

    if (!readOnly)
        await supabase.from("learning_records").upsert(
            {
                student_id: profile.user_id,
                offering_id: offeringId,
                lesson_id: lessonRow.id,
                last_accessed_at: new Date().toISOString(),
            },
            { onConflict: "student_id,offering_id,lesson_id" }
        );

    return {
        ...base,
        contentMarkdown: contentRow.content_markdown ?? "",
        files,
        check: check
            ? {
                  id: check.id,
                  title: check.title,
                  passingScore: check.passing_score,
                  hasProgrammingQuestion,
                  executionAvailable,
                  questions: questions.map((question) => ({
                      id: question.id,
                      kind: question.kind as "single_choice" | "multiple_choice" | "boolean" | "python",
                      promptMarkdown: question.prompt_markdown,
                      options: question.kind === "python" ? [] : question.options,
                      points: question.points,
                      position: question.position,
                  })),
              }
            : null,
    };
}

export async function task(ctx: AuthedContext): Promise<StudentTaskDetail> {
    const offeringId = uuid(ctx.params.offeringId, "offeringId");
    const taskSlug = ctx.params.taskSlug ?? "";
    const { supabase, profile } = ctx.principal;

    const { offering, readOnly } = await authorizedOffering(ctx, offeringId);

    const { data: taskData } = await supabase
        .from("tasks")
        .select("id, course_version_id, slug, title, kind, required, position, available_from, due_at")
        .eq("course_version_id", offering.course_version_id)
        .eq("slug", taskSlug)
        .maybeSingle();
    const taskRow = taskData as TaskRow | null;
    if (!taskRow) throw errors.notFound("Task not found");

    const { data: accessData } = await supabase.rpc("get_offering_task_access", { p_offering_id: offeringId });
    const access = asRows<TaskAccessRow>(accessData).find((row) => row.task_id === taskRow.id);
    if (!access) throw errors.notFound("Task not available");

    const version = one(offering.course_versions);
    const classInfo = one(offering.classes);
    const base = {
        offeringId,
        offeringName: offering.name,
        className: classInfo?.name ?? offering.name,
        courseTitle: version?.title ?? offering.name,
        timezone: offering.timezone,
        readOnly,
        isOpen: access.is_open,
    };
    const taskBase = {
        id: taskRow.id,
        slug: taskRow.slug,
        title: taskRow.title,
        required: taskRow.required,
        position: taskRow.position ?? 0,
        instructionsMarkdown: "",
        availableFrom: access.opens_at,
        dueAt: access.due_at,
    };

    if (!access.is_open) {
        return {
            ...base,
            task: taskBase,
            workspace: null,
            executionAvailable: false,
            hasPendingSubmission: false,
            submissions: [],
            testRuns: [],
            feedback: [],
        };
    }
    if (taskRow.kind && taskRow.kind !== "notebook") throw errors.notFound("Task is not a notebook task");

    const [{ data: taskContent }, { data: workspaceData }, { data: submissionData }] = await Promise.all([
        supabase.rpc("get_task_content", { p_offering_id: offeringId, p_task_id: taskRow.id }),
        supabase
            .from("notebook_workspaces")
            .select("document, revision, updated_at")
            .eq("student_id", profile.user_id)
            .eq("offering_id", offeringId)
            .eq("task_id", taskRow.id)
            .maybeSingle(),
        supabase
            .from("submission_snapshots")
            .select("id, status, created_at")
            .eq("student_id", profile.user_id)
            .eq("offering_id", offeringId)
            .eq("task_id", taskRow.id)
            .order("created_at", { ascending: false }),
    ]);

    const details = one(
        taskContent as
            | { instructions_markdown?: string; notebook_template?: unknown; environment_key?: string }
            | { instructions_markdown?: string; notebook_template?: unknown; environment_key?: string }[]
            | null
    );
    if (!details) throw errors.unavailable("Task content is not available");

    const submissions = asRows<SubmissionRow>(submissionData);
    const submissionIds = submissions.map((item) => item.id);
    const [testData, feedbackData] = await Promise.all([
        submissionIds.length
            ? supabase
                  .from("test_runs")
                  .select("id, submission_id, status, score, public_result, created_at")
                  .in("submission_id", submissionIds)
                  .order("created_at", { ascending: false })
            : Promise.resolve({ data: [] as TestRunRow[], error: null }),
        submissionIds.length
            ? supabase
                  .from("grade_feedback")
                  .select("id, submission_id, score, decision, feedback, created_at")
                  .in("submission_id", submissionIds)
                  .order("created_at", { ascending: false })
            : Promise.resolve({ data: [] as FeedbackRow[], error: null }),
    ]);

    const workspace = workspaceData as { document: unknown; revision: number } | null;
    const document: NotebookDocument = normalizeNotebook(workspace?.document ?? details.notebook_template);

    return {
        ...base,
        task: { ...taskBase, instructionsMarkdown: details.instructions_markdown ?? "" },
        workspace: { document, revision: workspace?.revision ?? 0 },
        executionAvailable: await isExecutionAvailable(ctx.principal.admin(), details.environment_key ?? ""),
        hasPendingSubmission: submissions.some((item) => item.status === "queued" || item.status === "running"),
        submissions: submissions.map((item) => ({ id: item.id, status: item.status, createdAt: item.created_at })),
        testRuns: asRows<TestRunRow>(testData.data).map((run) => ({
            id: run.id,
            submissionId: run.submission_id,
            status: run.status,
            score: run.score,
            publicResult: run.public_result,
            createdAt: run.created_at,
        })),
        feedback: asRows<FeedbackRow>(feedbackData.data).map((item) => ({
            id: item.id,
            submissionId: item.submission_id,
            score: item.score,
            decision: item.decision,
            feedback: item.feedback,
            createdAt: item.created_at,
        })),
    };
}

export async function classes(ctx: AuthedContext): Promise<StudentClassList> {
    return {
        classes: (await studentClasses(ctx, selectedWorkspace(ctx))).map(({ info, assignedAt }) => ({
            id: info.id,
            name: info.name,
            timezone: info.timezone,
            status: info.status,
            assignedAt,
        })),
    };
}

/* ---------------------------------------------------------------- 写接口 */

export async function saveNotebook(ctx: AuthedContext): Promise<SaveNotebookResult> {
    const body = await ctx.body<{ offeringId?: unknown; taskId?: unknown; document?: unknown; expectedRevision?: unknown }>();
    const offeringId = uuid(body.offeringId, "offeringId");
    await authorizedOffering(ctx, offeringId, true);
    const taskId = uuid(body.taskId, "taskId");
    const expectedRevision = num(body.expectedRevision, "expectedRevision", { min: 0, integer: true });
    record(body.document, "document");

    const result = await persistNotebook({
        supabase: ctx.principal.supabase,
        studentId: ctx.principal.profile.user_id,
        offeringId,
        taskId,
        document: body.document,
        expectedRevision,
    });
    if (result.status !== "saved") return { status: result.status };
    return { status: "saved", revision: result.revision };
}

export async function requestRun(ctx: AuthedContext): Promise<RunRequestResult> {
    const body = await ctx.body<{
        offeringId?: unknown;
        taskId?: unknown;
        revision?: unknown;
        document?: unknown;
        cellIndex?: unknown;
    }>();
    const offeringId = uuid(body.offeringId, "offeringId");
    const taskId = uuid(body.taskId, "taskId");
    const revision = num(body.revision, "revision", { min: 0, integer: true });
    await authorizedOffering(ctx, offeringId, true);
    const cellIndex = optionalNum(body.cellIndex, "cellIndex", { min: 0, max: 1000 });
    record(body.document, "document");

    const { supabase, profile, admin } = ctx.principal;
    const persisted = await persistNotebook({
        supabase,
        studentId: profile.user_id,
        offeringId,
        taskId,
        document: body.document,
        expectedRevision: revision,
    });
    if (persisted.status !== "saved") return { status: "error" };
    const savedRevision = persisted.revision;
    try {
        const execution = admin();
        if (!(await isExecutionAvailable(execution, persisted.environmentKey))) {
            return { status: "unavailable", revision: savedRevision };
        }
        const { data, error } = await execution.rpc("server_request_notebook_run", {
            p_student_id: profile.user_id,
            p_offering_id: offeringId,
            p_task_id: taskId,
            p_idempotency_key: randomUUID(),
            p_document: persisted.document,
            p_cell_index: cellIndex,
        });
        if (error || typeof data !== "string" || !data) {
            return { status: error?.code === "55000" ? "unavailable" : "error", revision: savedRevision };
        }
        return { status: "queued", runId: data, revision: savedRevision };
    } catch (error) {
        console.error("[api] Notebook run queue request failed", error);
        return { status: "error", revision: savedRevision };
    }
}

export async function runStatus(ctx: AuthedContext): Promise<RunStatus> {
    const runId = uuid(ctx.params.runId, "runId");
    const { data, error } = await ctx.principal.supabase
        .from("execution_runs")
        .select("status, result, offering_id")
        .eq("student_id", ctx.principal.profile.user_id)
        .eq("id", runId)
        .maybeSingle();
    if (error || !data) return { status: "unknown" };
    await enrolledOffering(ctx, data.offering_id);

    const row = data as { status: string; result: unknown };
    if (row.status === "queued" || row.status === "running") return { status: row.status };

    const result = (row.result ?? {}) as { outputs?: unknown; reason?: string };
    if (row.status === "timeout" || row.status === "resource_limit" || row.status === "system_failure") {
        return { status: row.status, reason: typeof result.reason === "string" ? result.reason : "unknown" };
    }
    if (!Array.isArray(result.outputs)) return { status: "unknown" };

    const outputs = result.outputs.flatMap((item): RunOutput[] => {
        if (!item || typeof item !== "object") return [];
        const candidate = item as Record<string, unknown>;
        if (typeof candidate.index !== "number") return [];
        return [
            {
                index: candidate.index,
                stdout: typeof candidate.stdout === "string" ? candidate.stdout : "",
                stderr: typeof candidate.stderr === "string" ? candidate.stderr : "",
                failed: candidate.failed === true,
            },
        ];
    });
    return { status: row.status === "failed" ? "failed" : "completed", outputs };
}

export async function submitNotebook(ctx: AuthedContext): Promise<SubmitNotebookResult> {
    const body = await ctx.body<{
        offeringId?: unknown;
        taskId?: unknown;
        revision?: unknown;
        document?: unknown;
    }>();
    const offeringId = uuid(body.offeringId, "offeringId");
    const taskId = uuid(body.taskId, "taskId");
    const revision = num(body.revision, "revision", { min: 0, integer: true });
    record(body.document, "document");

    const { supabase, profile, admin } = ctx.principal;
    await authorizedOffering(ctx, offeringId, true);
    const { data: pending, error: pendingError } = await supabase
        .from("submission_snapshots")
        .select("id")
        .eq("student_id", profile.user_id)
        .eq("offering_id", offeringId)
        .eq("task_id", taskId)
        .in("status", ["queued", "running"])
        .limit(1);
    if (pendingError) return { status: "error" };
    if ((pending ?? []).length) return { status: "pending" };

    const persisted = await persistNotebook({
        supabase,
        studentId: profile.user_id,
        offeringId,
        taskId,
        document: body.document,
        expectedRevision: revision,
    });
    if (persisted.status !== "saved") return { status: "error" };
    if (!(await isExecutionAvailable(admin(), persisted.environmentKey))) return { status: "unavailable" };

    const { error } = await admin().rpc("server_submit_notebook_snapshot", {
        p_student_id: profile.user_id,
        p_offering_id: offeringId,
        p_task_id: taskId,
        p_idempotency_key: randomUUID(),
        p_document_snapshot: persisted.document,
    });
    if (error) return { status: error.code === "23505" ? "pending" : "error" };
    return { status: "queued" };
}

export async function submitLessonCheck(ctx: AuthedContext): Promise<LessonCheckResult> {
    const body = await ctx.body<{ offeringId?: unknown; checkId?: unknown; answers?: unknown; runId?: unknown }>();
    const offeringId = uuid(body.offeringId, "offeringId");
    await authorizedOffering(ctx, offeringId, true);
    const checkId = uuid(body.checkId, "checkId");
    const answers = record(body.answers, "answers");
    const runId = body.runId === undefined || body.runId === null ? null : uuid(body.runId, "runId");

    const { data, error } = await ctx.principal.supabase.rpc("submit_lesson_check", {
        p_check_id: checkId,
        p_offering_id: offeringId,
        p_answers: answers,
        p_run_id: runId,
    });
    if (error) throw mapDbError(error);

    const result = (Array.isArray(data) ? data[0] : data) as { score?: unknown; passed?: unknown } | null;
    if (!result || typeof result.score !== "number" || typeof result.passed !== "boolean") {
        throw errors.unavailable("Check result is not available");
    }
    return { score: result.score, passed: result.passed };
}

const MAX_PROGRAMMING_ANSWERS = 5;
const MAX_PROGRAMMING_SOURCE = 512 * 1024;

function programmingAnswers(value: unknown): Record<string, string> {
    const answers = record(value, "answers");
    const entries = Object.entries(answers);
    if (entries.length < 1 || entries.length > MAX_PROGRAMMING_ANSWERS) {
        throw errors.invalid(`answers must contain 1-${MAX_PROGRAMMING_ANSWERS} programming questions`);
    }
    const result: Record<string, string> = {};
    for (const [questionId, code] of entries) {
        if (typeof code !== "string" || code.length > MAX_PROGRAMMING_SOURCE) {
            throw errors.invalid("answers must map question ids to code strings");
        }
        result[questionId] = code;
    }
    return result;
}

function readCheckQuestionResults(value: unknown): LessonCheckQuestionResult[] {
    const questions = (value as { questions?: unknown } | null)?.questions;
    if (!questions || typeof questions !== "object" || Array.isArray(questions)) return [];
    return Object.entries(questions as Record<string, unknown>).flatMap(([questionId, entry]) => {
        if (!entry || typeof entry !== "object") return [];
        const candidate = entry as { score?: unknown; public_tests?: unknown };
        const score = typeof candidate.score === "number" ? candidate.score : Number(candidate.score);
        if (!Number.isFinite(score)) return [];
        const publicTests = Array.isArray(candidate.public_tests)
            ? candidate.public_tests.flatMap((test) => {
                  if (!test || typeof test !== "object") return [];
                  const item = test as { name?: unknown; passed?: unknown };
                  if (typeof item.name !== "string" || typeof item.passed !== "boolean") return [];
                  return [{ name: item.name, passed: item.passed }];
              })
            : [];
        return [{ questionId, score, publicTests }];
    });
}

function readCheckReason(value: unknown): string | undefined {
    const reason = (value as { reason?: unknown } | null)?.reason;
    return typeof reason === "string" ? reason : undefined;
}

/** 入队编程题判分；执行环境与节点校验在数据库事务内完成。 */
export async function requestLessonCheckRun(ctx: AuthedContext): Promise<LessonCheckRunRequestResult> {
    const body = await ctx.body<{ offeringId?: unknown; checkId?: unknown; answers?: unknown }>();
    const offeringId = uuid(body.offeringId, "offeringId");
    await authorizedOffering(ctx, offeringId, true);
    const checkId = uuid(body.checkId, "checkId");
    const answers = programmingAnswers(body.answers);

    const { data, error } = await ctx.principal.admin().rpc("server_request_lesson_check_run", {
        p_student_id: ctx.principal.profile.user_id,
        p_offering_id: offeringId,
        p_check_id: checkId,
        p_idempotency_key: randomUUID(),
        p_answers: answers,
    });
    if (error) {
        if (error.code === "55000") return { status: "unavailable" };
        if (error.code === "42501" || error.code === "22023" || error.code === "42883" || error.code === "PGRST202") {
            return { status: "error" };
        }
        throw mapDbError(error);
    }
    if (data === null || data === undefined) throw errors.internal("Check run was not created");
    return { status: "queued", runId: String(data) };
}

/** 读取本学员的编程题判分进度与公开结果（RLS 限定本人）。 */
export async function lessonCheckRunStatus(ctx: AuthedContext): Promise<LessonCheckRunStatus> {
    const runId = uuid(ctx.params.runId, "runId");
    const { data, error } = await ctx.principal.supabase
        .from("lesson_check_runs")
        .select("status, result, offering_id")
        .eq("student_id", ctx.principal.profile.user_id)
        .eq("id", runId)
        .maybeSingle();
    if (error) throw mapDbError(error);
    if (data) await enrolledOffering(ctx, data.offering_id);

    const row = data as { status: string; result: unknown } | null;
    if (!row) return { status: "unknown" };
    switch (row.status) {
        case "queued":
            return { status: "queued" };
        case "running":
            return { status: "running" };
        case "completed":
            return { status: "completed", questions: readCheckQuestionResults(row.result) };
        case "timeout":
        case "resource_limit":
        case "system_failure":
            return {
                status: row.status,
                questions: readCheckQuestionResults(row.result),
                reason: readCheckReason(row.result),
            };
        default:
            return { status: "unknown" };
    }
}
