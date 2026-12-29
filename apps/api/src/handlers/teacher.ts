import { randomInt } from "node:crypto";
import type {
    TeacherClassList,
    TeacherWorkspace,
    TeacherCreateClassRequest,
    TeacherCourseDetail,
    TeacherCourseList,
    TeacherCourseVersionList,
    TeacherGradingList,
    TeacherLesson,
    TeacherOverview,
    TeacherRegistrationKey,
    TeacherRegistrationKeyList,
    TeacherSubmissionDetail,
    TeacherTask,
} from "@zentrix/package-api_client/types";
import {
    asRows,
    bool,
    errors,
    isoOrNull,
    list,
    mapDbError,
    num,
    one,
    optionalNum,
    optionalText,
    rawText,
    record,
    text,
    uuid,
} from "../http";
import { optionalUuid } from "../http";
import { checkCreation, courseLibrary, requireClass, requireResource, teacherClasses, teacherSelection } from "./teacher-scope";
import type { AuthedContext } from "../router";

interface SubmissionRow {
    id: string;
    student_id: string;
    task_id: string;
    offering_id: string;
    status: string;
    created_at: string;
    class_course_offerings:
        { class_id: string; name: string; timezone: string } | { class_id: string; name: string; timezone: string }[];
}

interface OfferingDetailRow {
    id: string;
    class_id: string;
    name: string;
    timezone: string;
    course_version_id: string;
    course_versions: { title: string; version_number: number } | { title: string; version_number: number }[];
}

const SLUG = /^[a-z0-9-]{2,100}$/;

function requireSlug(value: unknown, field: string): string {
    const slug = text(value, field, { max: 100 }).toLowerCase();
    if (!SLUG.test(slug)) throw errors.invalid(`${field} must match ${SLUG.source}`);
    return slug;
}

/* ---------------------------------------------------------------- 读接口 */

export async function overview(ctx: AuthedContext): Promise<TeacherOverview> {
    const { supabase } = ctx.principal;
    const { classes } = await teacherClasses(ctx);
    const classIds = classes.map((item) => item.id);

    const [membershipResult, submissionResult] = await Promise.all([
        classIds.length
            ? supabase.from("class_memberships").select("id, class_id").in("class_id", classIds).is("removed_at", null)
            : Promise.resolve({ data: [] as unknown[], error: null }),
        classIds.length
            ? supabase
                  .from("submission_snapshots")
                  .select(
                      "id, student_id, task_id, offering_id, status, created_at, class_course_offerings!inner(class_id, name, timezone)"
                  )
                  .in("class_course_offerings.class_id", classIds)
                  .in("status", ["completed", "queued", "running", "system_failure"])
                  .order("created_at", { ascending: false })
                  .limit(40)
            : Promise.resolve({ data: [] as SubmissionRow[], error: null }),
    ]);

    if (membershipResult.error) throw mapDbError(membershipResult.error);
    if (submissionResult.error) throw mapDbError(submissionResult.error);
    const submissions = scopedSubmissions(submissionResult.data, classIds);
    const submissionIds = submissions.map((row) => row.id);
    const studentIds = [...new Set(submissions.map((row) => row.student_id))];
    const taskIds = [...new Set(submissions.map((row) => row.task_id))];

    const [gradeResult, testResult, studentResult, taskResult] = await Promise.all([
        submissionIds.length
            ? supabase
                  .from("grade_feedback")
                  .select("id, submission_id, decision, created_at")
                  .in("submission_id", submissionIds)
            : Promise.resolve({ data: [] as { submission_id: string }[], error: null }),
        submissionIds.length
            ? supabase
                  .from("test_runs")
                  .select("submission_id, status, score, created_at")
                  .in("submission_id", submissionIds)
                  .order("created_at", { ascending: false })
            : Promise.resolve({ data: [] as { submission_id: string; status: string; score: number | null }[], error: null }),
        studentIds.length
            ? supabase.from("profiles").select("user_id, display_name").in("user_id", studentIds)
            : Promise.resolve({ data: [] as { user_id: string; display_name: string }[], error: null }),
        taskIds.length
            ? supabase.from("tasks").select("id, title").in("id", taskIds)
            : Promise.resolve({ data: [] as { id: string; title: string }[], error: null }),
    ]);

    const graded = new Set(asRows<{ submission_id: string }>(gradeResult.data).map((row) => row.submission_id));
    const studentNames = new Map(
        asRows<{ user_id: string; display_name: string }>(studentResult.data).map((row) => [row.user_id, row.display_name])
    );
    const taskNames = new Map(asRows<{ id: string; title: string }>(taskResult.data).map((row) => [row.id, row.title]));
    const latestTest = new Map<string, string>();
    for (const run of asRows<{ submission_id: string; status: string }>(testResult.data)) {
        if (!latestTest.has(run.submission_id)) latestTest.set(run.submission_id, run.status);
    }

    const pending = submissions.filter((row) => row.status === "completed" && !graded.has(row.id));
    const platformFailures = submissions.filter((row) => row.status === "system_failure");

    return {
        metrics: {
            assignedClasses: classes.length,
            students: asRows<unknown>(membershipResult.data).length,
            toReview: pending.length,
        },
        pending: pending.slice(0, 8).map((row) => {
            const offering = one(row.class_course_offerings);
            return {
                submissionId: row.id,
                taskTitle: taskNames.get(row.task_id) ?? "",
                studentName: studentNames.get(row.student_id) ?? "—",
                offeringName: offering?.name ?? "—",
                timezone: offering?.timezone ?? "UTC",
                createdAt: row.created_at,
                testStatus: latestTest.get(row.id) ?? null,
            };
        }),
        platformFailures: platformFailures.slice(0, 5).map((row) => {
            const offering = one(row.class_course_offerings);
            return {
                submissionId: row.id,
                taskTitle: taskNames.get(row.task_id) ?? "",
                studentName: studentNames.get(row.student_id) ?? "—",
                offeringName: offering?.name ?? "—",
                timezone: offering?.timezone ?? "UTC",
                createdAt: row.created_at,
            };
        }),
        classes: classes.map((item) => ({ id: item.id, name: item.name, status: item.status })),
    };
}

export async function courses(ctx: AuthedContext): Promise<TeacherCourseList> {
    await courseLibrary(ctx);
    const { data, error } = await ctx.principal.supabase
        .from("courses")
        .select("id, slug, title, summary, status, updated_at")
        .order("updated_at", { ascending: false });
    if (error) throw mapDbError(error);
    return {
        courses: asRows<{ id: string; slug: string; title: string; summary: string; status: string; updated_at: string }>(
            data
        ).map((course) => ({
            id: course.id,
            slug: course.slug,
            title: course.title,
            summary: course.summary,
            status: course.status,
            updatedAt: course.updated_at,
        })),
    };
}

interface RawLesson {
    id: string;
    slug: string;
    title: string;
    content_markdown: string;
    position: number;
    required: boolean;
    available_from: string | null;
    check: null | {
        id: string;
        title: string;
        passing_score: number;
        questions: {
            id: string;
            kind: string;
            prompt_markdown: string;
            options: { id: string; label: string }[];
            points: number;
            position: number;
            correct_answer: unknown;
            test_config: unknown;
        }[];
    };
}

interface RawTask {
    id: string;
    slug: string;
    title: string;
    instructions_markdown: string;
    required: boolean;
    position: number;
    environment_key: string | null;
    notebook_template: unknown;
    test_config: unknown;
    grading_rubric: unknown;
    available_from: string | null;
    due_at: string | null;
    auto_test_weight: number;
    manual_weight: number;
    passing_score: number;
    minimum_auto_score: number | null;
    minimum_manual_score: number | null;
}

interface RawCourseDetail {
    course: { id: string; slug: string; title: string; summary: string; status: string };
    version: { id: string; version_number: number; status: string; title: string; description: string };
    lessons: RawLesson[];
    tasks: RawTask[];
}

export async function courseVersions(ctx: AuthedContext): Promise<TeacherCourseVersionList> {
    await courseLibrary(ctx);
    const courseId = uuid(ctx.params.courseId, "courseId");
    const { data, error } = await ctx.principal.supabase.rpc("teacher_list_course_versions", { p_course_id: courseId });
    if (error) throw mapDbError(error);
    const versions = asRows<{
        id: string;
        version_number: number;
        status: string;
        title: string;
        description: string;
        created_at: string;
        published_at: string | null;
    }>(data);
    return {
        versions: versions.map((version) => ({
            id: version.id,
            versionNumber: version.version_number,
            status: version.status,
            title: version.title,
            description: version.description,
            createdAt: version.created_at,
            publishedAt: version.published_at,
        })),
    };
}

export async function course(ctx: AuthedContext): Promise<TeacherCourseDetail> {
    await courseLibrary(ctx);
    const courseId = uuid(ctx.params.courseId, "courseId");
    const versionId = ctx.url.searchParams.has("versionId") ? uuid(ctx.url.searchParams.get("versionId"), "versionId") : null;
    const { data, error } = versionId
        ? await ctx.principal.supabase.rpc("teacher_get_course_version_detail", {
              p_course_id: courseId,
              p_version_id: versionId,
          })
        : await ctx.principal.supabase.rpc("teacher_get_course_detail", { p_course_id: courseId });
    if (error) throw mapDbError(error);
    const detail = data as RawCourseDetail | null;
    if (!detail?.course) throw errors.notFound("Course not found");

    const lessons: TeacherLesson[] = (detail.lessons ?? []).map((lesson) => ({
        id: lesson.id,
        slug: lesson.slug,
        title: lesson.title,
        contentMarkdown: lesson.content_markdown,
        position: lesson.position,
        required: lesson.required,
        availableFrom: lesson.available_from,
        check: lesson.check
            ? {
                  id: lesson.check.id,
                  title: lesson.check.title,
                  passingScore: lesson.check.passing_score,
                  questions: (lesson.check.questions ?? []).map((question) => ({
                      id: question.id,
                      kind: question.kind,
                      promptMarkdown: question.prompt_markdown,
                      options: question.options,
                      points: question.points,
                      position: question.position,
                      correctAnswer: question.correct_answer,
                      testConfig: question.test_config,
                  })),
              }
            : null,
    }));
    const tasks: TeacherTask[] = (detail.tasks ?? []).map((task) => ({
        id: task.id,
        slug: task.slug,
        title: task.title,
        instructionsMarkdown: task.instructions_markdown,
        required: task.required,
        position: task.position,
        environmentKey: task.environment_key,
        notebookTemplate: task.notebook_template,
        testConfig: task.test_config,
        gradingRubric: task.grading_rubric,
        availableFrom: task.available_from,
        dueAt: task.due_at,
        autoTestWeight: task.auto_test_weight,
        manualWeight: task.manual_weight,
        passingScore: task.passing_score,
        minimumAutoScore: task.minimum_auto_score,
        minimumManualScore: task.minimum_manual_score,
    }));

    const requiredLessons = lessons.filter((lesson) => lesson.required);
    return {
        course: detail.course,
        version: { ...detail.version, versionNumber: detail.version.version_number },
        lessons,
        tasks,
        validation: {
            hasRequiredLesson: requiredLessons.length > 0,
            hasAllChecks: requiredLessons.length > 0 && requiredLessons.every((lesson) => Boolean(lesson.check)),
            hasRequiredTask: tasks.some((task) => task.required),
        },
    };
}

export async function workspaces(ctx: AuthedContext): Promise<{ workspaces: TeacherWorkspace[] }> {
    // This is a switcher: validate the current selection but list all creation targets.
    await teacherSelection(ctx);
    const admin = ctx.principal.admin();
    const userId = ctx.principal.profile.user_id;
    const { error: syncError } = await admin.rpc("server_sync_account_pause", { p_user: userId });
    if (syncError) throw mapDbError(syncError);

    // Effective entitlement can belong to a different workspace. Match both owner columns instead.
    const now = new Date().toISOString();
    const eligible = (ownerType: "account" | "organization") =>
        admin
            .from("subscriptions")
            .select("owner_id")
            .eq("owner_type", ownerType)
            .in("status", ["active", "trial"])
            .or(`current_period_end.is.null,current_period_end.gt.${now}`);
    const personal = await eligible("account").eq("owner_id", userId).limit(1);
    if (personal.error) throw mapDbError(personal.error);
    const choices: TeacherWorkspace[] = [
        { workspaceType: "personal", organizationId: null, name: "个人工作空间", canCreate: Boolean(personal.data?.length) },
    ];
    const batch = 100;
    for (let offset = 0; ; offset += batch) {
        const { data, error } = await admin
            .from("organization_members")
            .select("organization_id, organization:organizations!inner(name)")
            .eq("user_id", userId)
            .is("removed_at", null)
            .order("organization_id")
            .range(offset, offset + batch - 1);
        if (error) throw mapDbError(error);
        const memberships = asRows<{ organization_id: string; organization: { name: string } }>(data);
        if (!memberships.length) break;
        const ids = memberships.map((row) => row.organization_id);
        const enabled = new Set<string>();
        // Multiple subscriptions may share an owner; page by subscription, not by organization count.
        for (let start = 0; ; start += batch) {
            const result = await eligible("organization")
                .in("owner_id", ids)
                .order("id")
                .range(start, start + batch - 1);
            if (result.error) throw mapDbError(result.error);
            const rows = asRows<{ owner_id: string }>(result.data);
            for (const row of rows) enabled.add(row.owner_id);
            if (rows.length < batch || enabled.size === ids.length) break;
        }
        for (const row of memberships) {
            choices.push({
                workspaceType: "organization",
                organizationId: row.organization_id,
                name: row.organization.name,
                canCreate: enabled.has(row.organization_id),
            });
        }
        if (memberships.length < batch) break;
    }
    return { workspaces: choices };
}

export async function createClass(ctx: AuthedContext) {
    const body = await ctx.body<TeacherCreateClassRequest>();
    if (body.workspaceType !== "personal" && body.workspaceType !== "organization") throw errors.invalid("请选择建班工作空间");
    if (body.workspaceType === "personal" && body.organizationId !== null) throw errors.invalid("个人班级不能指定组织");
    const organizationId = body.workspaceType === "organization" ? uuid(body.organizationId, "organizationId").toLowerCase() : null;
    await checkCreation(ctx, organizationId ? `org:${organizationId}` : "personal");
    // The authenticated RPC checks the current membership and workspace subscription atomically.
    const { data, error } = await ctx.principal.supabase.rpc("teacher_create_class", {
        p_name: text(body.name, "name", { max: 120 }),
        p_timezone: text(body.timezone, "timezone", { max: 100 }),
        p_workspace_type: body.workspaceType,
        p_organization_id: organizationId,
    });
    if (error?.code === "55000") throw errors.conflict("所选工作空间没有有效授权，请刷新后重试。");
    if (error?.code === "42501") throw errors.forbidden("教师身份或组织成员资格已变更，请刷新后重试。");
    if (error?.code === "22023") throw errors.invalid("请检查班级名称、时区和工作空间。");
    if (error) throw mapDbError(error);
    if (!data) throw errors.internal("未返回班级编号");
    return { classId: String(data) };
}

export async function classes(ctx: AuthedContext): Promise<TeacherClassList> {
    const { supabase } = ctx.principal;
    const { classes, selected } = await teacherClasses(ctx);
    const classIds = classes.map((item) => item.id);

    const [membershipResult, offeringResult] = await Promise.all([
        classIds.length
            ? supabase.from("class_memberships").select("class_id, student_id").in("class_id", classIds).is("removed_at", null)
            : Promise.resolve({ data: [] as { class_id: string; student_id: string }[], error: null }),
        classIds.length
            ? supabase
                  .from("class_course_offerings")
                  .select(
                      "id, class_id, name, timezone, status, course_version_id, course_versions!inner(title, version_number)"
                  )
                  .in("class_id", classIds)
                  .order("created_at", { ascending: false })
            : Promise.resolve({
                  data: [] as {
                      id: string;
                      class_id: string;
                      name: string;
                      timezone: string;
                      course_version_id: string;
                      course_versions: { title: string; version_number: number } | { title: string; version_number: number }[];
                  }[],
                  error: null,
              }),
    ]);

    const memberRows = asRows<{ class_id: string; student_id: string }>(membershipResult.data);
    const offeringRows = asRows<OfferingDetailRow>(offeringResult.data);
    const studentIds = [...new Set(memberRows.map((row) => row.student_id))];
    const offeringIds = offeringRows.map((row) => row.id);
    const versionIds = [...new Set(offeringRows.map((row) => row.course_version_id))];

    const [studentResult, lessonResult, progressResult, draftResult, versionResult] = await Promise.all([
        studentIds.length
            ? supabase.from("profiles").select("user_id, display_name").in("user_id", studentIds)
            : Promise.resolve({ data: [] as { user_id: string; display_name: string }[], error: null }),
        versionIds.length
            ? supabase.from("lessons").select("id, course_version_id").in("course_version_id", versionIds).eq("required", true)
            : Promise.resolve({ data: [] as { id: string; course_version_id: string }[], error: null }),
        offeringIds.length
            ? supabase
                  .from("learning_records")
                  .select("student_id, offering_id, lesson_id, completed_at")
                  .in("offering_id", offeringIds)
            : Promise.resolve({
                  data: [] as { student_id: string; offering_id: string; lesson_id: string; completed_at: string | null }[],
                  error: null,
              }),
        offeringIds.length
            ? supabase.from("notebook_workspaces").select("student_id, offering_id, task_id").in("offering_id", offeringIds)
            : Promise.resolve({ data: [] as { student_id: string; offering_id: string }[], error: null }),
        selected?.entitlement?.readOnly ? Promise.resolve({ data: [] }) : supabase.rpc("teacher_list_assignable_versions"),
    ]);

    const studentNames = new Map(
        asRows<{ user_id: string; display_name: string }>(studentResult.data).map((row) => [row.user_id, row.display_name])
    );
    const requiredByVersion = new Map<string, string[]>();
    for (const lesson of asRows<{ id: string; course_version_id: string }>(lessonResult.data)) {
        const lessonIds = requiredByVersion.get(lesson.course_version_id) ?? [];
        lessonIds.push(lesson.id);
        requiredByVersion.set(lesson.course_version_id, lessonIds);
    }
    const completedRecords = new Set(
        asRows<{ student_id: string; offering_id: string; lesson_id: string; completed_at: string | null }>(progressResult.data)
            .filter((row) => row.completed_at)
            .map((row) => `${row.student_id}:${row.offering_id}:${row.lesson_id}`)
    );
    const drafts = new Map<string, number>();
    for (const draft of asRows<{ student_id: string; offering_id: string }>(draftResult.data)) {
        const key = `${draft.student_id}:${draft.offering_id}`;
        drafts.set(key, (drafts.get(key) ?? 0) + 1);
    }

    const accessByOffering = new Map<
        string,
        {
            lessons: { lessonId: string; slug: string; title: string; opensAt: string | null }[];
            tasks: { taskId: string; slug: string; title: string; availableFrom: string | null; dueAt: string | null }[];
        }
    >();
    await Promise.all(
        offeringRows.map(async (offering) => {
            const [{ data: lessonAccess }, { data: taskAccess }] = await Promise.all([
                supabase.rpc("get_offering_lesson_access", { p_offering_id: offering.id }),
                supabase.rpc("get_offering_task_access", { p_offering_id: offering.id }),
            ]);
            accessByOffering.set(offering.id, {
                lessons: asRows<{ lesson_id: string; slug: string; title: string; opens_at: string | null }>(lessonAccess).map(
                    (row) => ({ lessonId: row.lesson_id, slug: row.slug, title: row.title, opensAt: row.opens_at })
                ),
                tasks: asRows<{ task_id: string; slug: string; title: string; opens_at: string | null; due_at: string | null }>(
                    taskAccess
                ).map((row) => ({
                    taskId: row.task_id,
                    slug: row.slug,
                    title: row.title,
                    availableFrom: row.opens_at,
                    dueAt: row.due_at,
                })),
            });
        })
    );

    return {
        classes: classes.map((classInfo) => {
            const classMembers = memberRows.filter((row) => row.class_id === classInfo.id);
            const classOfferings = offeringRows.filter((row) => row.class_id === classInfo.id);
            const requiredTotal = classOfferings.reduce(
                (sum, offering) => sum + (requiredByVersion.get(offering.course_version_id)?.length ?? 0),
                0
            );
            return {
                id: classInfo.id,
                workspaceType: classInfo.workspace_type,
                personalOwnerId: classInfo.personal_owner_id,
                organizationId: classInfo.organization_id,
                name: classInfo.name,
                timezone: classInfo.timezone,
                status: classInfo.status,
                memberCount: classMembers.length,
                offerings: classOfferings.map((offering) => {
                    const version = one(offering.course_versions);
                    const access = accessByOffering.get(offering.id);
                    return {
                        id: offering.id,
                        name: offering.name,
                        timezone: offering.timezone,
                        versionId: offering.course_version_id,
                        versionTitle: version?.title ?? "",
                        versionNumber: version?.version_number ?? 0,
                        lessons: access?.lessons ?? [],
                        tasks: access?.tasks ?? [],
                    };
                }),
                learners: classMembers.map((membership) => {
                    const keys = classOfferings.flatMap((offering) =>
                        (requiredByVersion.get(offering.course_version_id) ?? []).map(
                            (lessonId) => `${membership.student_id}:${offering.id}:${lessonId}`
                        )
                    );
                    const done = keys.filter((key) => completedRecords.has(key)).length;
                    const draftCount = classOfferings.reduce(
                        (sum, offering) => sum + (drafts.get(`${membership.student_id}:${offering.id}`) ?? 0),
                        0
                    );
                    return {
                        studentId: membership.student_id,
                        name: studentNames.get(membership.student_id) ?? "—",
                        done,
                        total: requiredTotal,
                        percent: keys.length ? Math.round((done / keys.length) * 100) : 0,
                        drafts: draftCount,
                    };
                }),
            };
        }),
        assignableVersions: asRows<{ id: string; title: string; version_number: number; course_title: string }>(
            versionResult.data
        ).map((version) => ({
            id: version.id,
            title: version.title,
            versionNumber: version.version_number,
            courseTitle: version.course_title,
        })),
    };
}

function scopedSubmissions(data: unknown, classIds: string[]) {
    const allowed = new Set(classIds);
    return asRows<SubmissionRow>(data).filter((row) => {
        const offering = one(row.class_course_offerings);
        return offering && allowed.has(offering.class_id);
    });
}

export async function grading(ctx: AuthedContext): Promise<TeacherGradingList> {
    const { classes } = await teacherClasses(ctx);
    const classIds = classes.map((item) => item.id);
    if (!classIds.length) return { submissions: [] };
    const { supabase } = ctx.principal;
    const { data, error } = await supabase
        .from("submission_snapshots")
        .select(
            "id, student_id, task_id, offering_id, status, created_at, class_course_offerings!inner(class_id, name, timezone)"
        )
        .in("class_course_offerings.class_id", classIds)
        .in("status", ["completed", "queued", "running", "system_failure"])
        .order("created_at", { ascending: false })
        .limit(100);
    if (error) throw mapDbError(error);

    const rows = scopedSubmissions(data, classIds);
    const submissionIds = rows.map((row) => row.id);
    const studentIds = [...new Set(rows.map((row) => row.student_id))];
    const taskIds = [...new Set(rows.map((row) => row.task_id))];

    const [profileResult, taskResult, testResult, feedbackResult] = await Promise.all([
        studentIds.length
            ? supabase.from("profiles").select("user_id, display_name").in("user_id", studentIds)
            : Promise.resolve({ data: [] as { user_id: string; display_name: string }[], error: null }),
        taskIds.length
            ? supabase.from("tasks").select("id, title, slug").in("id", taskIds)
            : Promise.resolve({ data: [] as { id: string; title: string; slug: string }[], error: null }),
        submissionIds.length
            ? supabase
                  .from("test_runs")
                  .select("submission_id, status, created_at")
                  .in("submission_id", submissionIds)
                  .order("created_at", { ascending: false })
            : Promise.resolve({ data: [] as { submission_id: string; status: string }[], error: null }),
        submissionIds.length
            ? supabase
                  .from("grade_feedback")
                  .select("submission_id, decision, created_at")
                  .in("submission_id", submissionIds)
                  .order("created_at", { ascending: false })
            : Promise.resolve({ data: [] as { submission_id: string; decision: string }[], error: null }),
    ]);

    const studentNames = new Map(
        asRows<{ user_id: string; display_name: string }>(profileResult.data).map((row) => [row.user_id, row.display_name])
    );
    const tasks = new Map(asRows<{ id: string; title: string; slug: string }>(taskResult.data).map((row) => [row.id, row]));
    const latestTest = new Map<string, string>();
    for (const run of asRows<{ submission_id: string; status: string }>(testResult.data)) {
        if (!latestTest.has(run.submission_id)) latestTest.set(run.submission_id, run.status);
    }
    const decisions = new Map<string, string>();
    for (const item of asRows<{ submission_id: string; decision: string }>(feedbackResult.data)) {
        if (!decisions.has(item.submission_id)) decisions.set(item.submission_id, item.decision);
    }

    return {
        submissions: rows.map((row) => {
            const offering = one(row.class_course_offerings);
            const task = tasks.get(row.task_id);
            return {
                submissionId: row.id,
                taskTitle: task?.title ?? "",
                taskSlug: task?.slug ?? "",
                studentName: studentNames.get(row.student_id) ?? "—",
                offeringName: offering?.name ?? "—",
                timezone: offering?.timezone ?? "UTC",
                status: row.status,
                createdAt: row.created_at,
                testStatus: latestTest.get(row.id) ?? null,
                decision: decisions.get(row.id) ?? null,
            };
        }),
    };
}

function readCells(value: unknown): TeacherSubmissionDetail["cells"] {
    if (!value || typeof value !== "object" || !Array.isArray((value as { cells?: unknown }).cells)) return [];
    return (value as { cells: unknown[] }).cells.flatMap((cell, index) => {
        if (!cell || typeof cell !== "object") return [];
        const item = cell as { id?: unknown; cell_type?: unknown; source?: unknown };
        if (item.cell_type !== "code" && item.cell_type !== "markdown") return [];
        const source =
            typeof item.source === "string"
                ? item.source
                : Array.isArray(item.source)
                  ? item.source.filter((line): line is string => typeof line === "string").join("")
                  : "";
        return [{ id: typeof item.id === "string" ? item.id : `cell-${index}`, cellType: item.cell_type, source }];
    });
}

export async function submission(ctx: AuthedContext): Promise<TeacherSubmissionDetail> {
    const submissionId = uuid(ctx.params.submissionId, "submissionId");
    const { supabase } = ctx.principal;

    const { data: submissionData, error } = await supabase
        .from("submission_snapshots")
        .select(
            "id, student_id, offering_id, task_id, document_snapshot, environment_key, status, created_at, class_course_offerings!inner(id, class_id, name, timezone, course_version_id)"
        )
        .eq("id", submissionId)
        .maybeSingle();
    if (error) throw mapDbError(error);
    const row = submissionData as (SubmissionRow & { document_snapshot: unknown; environment_key: string }) | null;
    if (!row) throw errors.notFound("Submission not found");

    const offering = one(row.class_course_offerings);
    if (!offering?.class_id) throw errors.notFound("Submission context not found");
    await requireClass(ctx, offering.class_id, false);
    const [profileResult, taskResult, runsResult, gradesResult, workspaceResult] = await Promise.all([
        supabase.from("profiles").select("user_id, display_name").eq("user_id", row.student_id).maybeSingle(),
        supabase.rpc("teacher_get_submission_task", { p_submission_id: row.id }).maybeSingle(),
        supabase
            .from("test_runs")
            .select("id, status, score, public_result, created_at")
            .eq("submission_id", row.id)
            .order("created_at", { ascending: false }),
        supabase
            .from("grade_feedback")
            .select("id, score, feedback, decision, reason, rubric, created_at")
            .eq("submission_id", row.id)
            .order("created_at", { ascending: false }),
        supabase
            .from("notebook_workspaces")
            .select("document")
            .eq("student_id", row.student_id)
            .eq("offering_id", row.offering_id)
            .eq("task_id", row.task_id)
            .maybeSingle(),
    ]);

    const task = taskResult.data as {
        id: string;
        title: string;
        slug: string;
        instructions_markdown: string;
        auto_test_weight: number;
        manual_weight: number;
        passing_score: number;
        grading_rubric: unknown;
    } | null;
    if (!task || !offering) throw errors.notFound("Submission context not found");

    const profile = profileResult.data as { display_name?: string } | null;
    const workspace = workspaceResult.data as { document: unknown } | null;

    return {
        submissionId: row.id,
        status: row.status,
        environmentKey: row.environment_key,
        createdAt: row.created_at,
        offeringId: row.offering_id,
        offeringName: offering.name,
        timezone: offering.timezone,
        studentName: profile?.display_name ?? "—",
        task: {
            id: task.id,
            title: task.title,
            slug: task.slug,
            instructionsMarkdown: task.instructions_markdown,
            autoTestWeight: task.auto_test_weight,
            manualWeight: task.manual_weight,
            passingScore: task.passing_score,
            gradingRubric: task.grading_rubric,
        },
        cells: readCells(workspace?.document ?? row.document_snapshot),
        testRuns: asRows<{ id: string; status: string; score: number | null; public_result: unknown; created_at: string }>(
            runsResult.data
        ).map((run) => ({
            id: run.id,
            status: run.status,
            score: run.score,
            publicResult: run.public_result,
            createdAt: run.created_at,
        })),
        grades: asRows<{
            id: string;
            score: number;
            feedback: string;
            decision: string;
            reason: string | null;
            rubric: unknown;
            created_at: string;
        }>(gradesResult.data).map((grade) => ({
            id: grade.id,
            score: grade.score,
            feedback: grade.feedback,
            decision: grade.decision,
            reason: grade.reason,
            rubric: grade.rubric,
            createdAt: grade.created_at,
        })),
    };
}

/* ---------------------------------------------------------------- 写接口 */

export async function createCourse(ctx: AuthedContext) {
    await courseLibrary(ctx, true);
    const body = await ctx.body<{ slug?: unknown; title?: unknown; summary?: unknown }>();
    const slug = requireSlug(body.slug, "slug");
    const title = text(body.title, "title", { max: 180 });
    const summary = optionalText(body.summary, "summary", { max: 4000 });

    const { data, error } = await ctx.principal.supabase.rpc("teacher_create_course", {
        p_slug: slug,
        p_title: title,
        p_summary: summary,
    });
    if (error) throw mapDbError(error);
    if (typeof data !== "string") throw errors.internal("Course was not created");
    return { courseId: data };
}

export async function saveCourse(ctx: AuthedContext) {
    await courseLibrary(ctx, true);
    const courseId = uuid(ctx.params.courseId, "courseId");
    const body = await ctx.body<{
        title?: unknown;
        slug?: unknown;
        summary?: unknown;
        versionTitle?: unknown;
        description?: unknown;
    }>();
    const slug = requireSlug(body.slug, "slug");
    const title = text(body.title, "title", { max: 180 });
    const summary = optionalText(body.summary, "summary", { max: 4000 });
    const versionTitle = text(body.versionTitle, "versionTitle", { max: 180 });
    const description = optionalText(body.description, "description", { max: 10000 });

    const { error } = await ctx.principal.supabase.rpc("teacher_save_course", {
        p_course_id: courseId,
        p_title: title,
        p_slug: slug,
        p_summary: summary,
        p_version_title: versionTitle,
        p_description: description,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}

export async function createVersion(ctx: AuthedContext) {
    await courseLibrary(ctx, true);
    const courseId = uuid(ctx.params.courseId, "courseId");
    const body = await ctx.body<{ title?: unknown; description?: unknown }>();
    const title = text(body.title, "title", { max: 180 });
    const description = optionalText(body.description, "description", { max: 10000 });

    const { data, error } = await ctx.principal.supabase.rpc("teacher_create_course_version", {
        p_course_id: courseId,
        p_title: title,
        p_description: description,
    });
    if (error) throw mapDbError(error);
    return { versionId: uuid(data, "versionId") };
}

export async function saveVersion(ctx: AuthedContext) {
    await courseLibrary(ctx, true);
    const versionId = uuid(ctx.params.versionId, "versionId");
    const body = await ctx.body<{ title?: unknown; description?: unknown }>();
    const title = text(body.title, "title", { max: 180 });
    const description = optionalText(body.description, "description", { max: 10000 });

    const { error } = await ctx.principal.supabase.rpc("teacher_save_course_version", {
        p_version_id: versionId,
        p_title: title,
        p_description: description,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}

export async function saveLesson(ctx: AuthedContext) {
    await courseLibrary(ctx, true);
    const versionId = uuid(ctx.params.versionId, "versionId");
    const body = await ctx.body<{
        lessonId?: unknown;
        slug?: unknown;
        title?: unknown;
        contentMarkdown?: unknown;
        position?: unknown;
        required?: unknown;
        availableFrom?: unknown;
    }>();
    const lessonId = optionalUuid(body.lessonId, "lessonId");
    const slug = requireSlug(body.slug, "slug");
    const title = text(body.title, "title", { max: 180 });
    const content = rawText(body.contentMarkdown, "contentMarkdown", { max: 250000 });
    const position = num(body.position, "position", { min: 0, integer: true });
    const required = bool(body.required, "required");
    const availableFrom = isoOrNull(body.availableFrom, "availableFrom");

    const { error } = await ctx.principal.supabase.rpc("teacher_save_lesson", {
        p_version_id: versionId,
        p_lesson_id: lessonId,
        p_slug: slug,
        p_title: title,
        p_content_markdown: content,
        p_position: position,
        p_required: required,
        p_available_from: availableFrom,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}

export async function saveLessonCheck(ctx: AuthedContext) {
    await courseLibrary(ctx, true);
    const versionId = uuid(ctx.params.versionId, "versionId");
    const lessonId = uuid(ctx.params.lessonId, "lessonId");
    const body = await ctx.body<{ title?: unknown; passingScore?: unknown; questions?: unknown }>();
    const title = text(body.title, "title", { max: 180 });
    const passingScore = num(body.passingScore, "passingScore", { min: 0, max: 100 });
    const questions = list(body.questions, "questions", { min: 1, max: 100 });

    const { error } = await ctx.principal.supabase.rpc("teacher_save_lesson_check", {
        p_version_id: versionId,
        p_lesson_id: lessonId,
        p_check_title: title,
        p_passing_score: passingScore,
        p_questions: questions,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}

export async function saveTask(ctx: AuthedContext) {
    await courseLibrary(ctx, true);
    const versionId = uuid(ctx.params.versionId, "versionId");
    const body = await ctx.body<Record<string, unknown>>();

    const taskId = optionalUuid(body.taskId, "taskId");
    const slug = requireSlug(body.slug, "slug");
    const title = text(body.title, "title", { max: 180 });
    const instructions = rawText(body.instructionsMarkdown, "instructionsMarkdown", { max: 100000 });
    const position = num(body.position, "position", { min: 0, integer: true });
    const environmentKey = text(body.environmentKey, "environmentKey", { max: 100 });
    const required = bool(body.required, "required");
    const template = record(body.notebookTemplate, "notebookTemplate");
    const testConfig = record(body.testConfig, "testConfig");
    const gradingRubric = record(body.gradingRubric, "gradingRubric");
    const availableFrom = isoOrNull(body.availableFrom, "availableFrom");
    const dueAt = isoOrNull(body.dueAt, "dueAt");
    const autoWeight = num(body.autoTestWeight, "autoTestWeight", { min: 0, max: 100 });
    const manualWeight = num(body.manualWeight, "manualWeight", { min: 0, max: 100 });
    const passingScore = num(body.passingScore, "passingScore", { min: 0, max: 100 });
    const minimumAutoScore = optionalNum(body.minimumAutoScore, "minimumAutoScore", { min: 0, max: 100 });
    const minimumManualScore = optionalNum(body.minimumManualScore, "minimumManualScore", { min: 0, max: 100 });
    if (autoWeight + manualWeight !== 100) throw errors.invalid("autoTestWeight + manualWeight must equal 100");

    const { error } = await ctx.principal.supabase.rpc("teacher_save_task", {
        p_version_id: versionId,
        p_task_id: taskId,
        p_slug: slug,
        p_title: title,
        p_instructions_markdown: instructions,
        p_required: required,
        p_position: position,
        p_environment_key: environmentKey,
        p_notebook_template: template,
        p_test_config: testConfig,
        p_grading_rubric: gradingRubric,
        p_available_from: availableFrom,
        p_due_at: dueAt,
        p_auto_test_weight: autoWeight,
        p_manual_weight: manualWeight,
        p_passing_score: passingScore,
        p_minimum_auto_score: minimumAutoScore,
        p_minimum_manual_score: minimumManualScore,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}

export async function submitCourse(ctx: AuthedContext) {
    await courseLibrary(ctx, true);
    const courseId = uuid(ctx.params.courseId, "courseId");
    const { error } = await ctx.principal.supabase.rpc("teacher_submit_course_for_review", { p_course_id: courseId });
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}

export async function createOffering(ctx: AuthedContext) {
    const body = await ctx.body<{ classId?: unknown; versionId?: unknown; name?: unknown; timezone?: unknown }>();
    const classId = uuid(body.classId, "classId");
    await requireClass(ctx, classId);
    const versionId = uuid(body.versionId, "versionId");
    const name = text(body.name, "name", { max: 120 });
    const timezone = text(body.timezone, "timezone", { max: 64 });

    const { error } = await ctx.principal.supabase.rpc("teacher_create_offering", {
        p_class_id: classId,
        p_version_id: versionId,
        p_name: name,
        p_timezone: timezone,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}

export async function saveOfferingRules(ctx: AuthedContext) {
    const offeringId = uuid(ctx.params.offeringId, "offeringId");
    await requireResource(ctx, "class_course_offerings", offeringId);
    const body = await ctx.body<{ lessonRules?: unknown; taskRules?: unknown }>();
    const lessonRules = list(body.lessonRules, "lessonRules", { max: 500 });
    const taskRules = list(body.taskRules, "taskRules", { max: 500 });

    const { error } = await ctx.principal.supabase.rpc("teacher_save_offering_rules", {
        p_offering_id: offeringId,
        p_lesson_rules: lessonRules,
        p_task_rules: taskRules,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}

export async function grade(ctx: AuthedContext) {
    const submissionId = uuid(ctx.params.submissionId, "submissionId");
    await requireResource(ctx, "submission_snapshots", submissionId);
    const body = await ctx.body<{
        rubric?: unknown;
        manualScore?: unknown;
        feedback?: unknown;
        decision?: unknown;
        reason?: unknown;
    }>();
    const rubric = record(body.rubric, "rubric");
    const manualScore = num(body.manualScore, "manualScore", { min: 0, max: 100 });
    const feedback = optionalText(body.feedback, "feedback", { max: 20000 });
    const decision = body.decision;
    if (decision !== "passed" && decision !== "needs_revision") {
        throw errors.invalid("decision must be passed or needs_revision");
    }
    const reason =
        body.reason === null || body.reason === undefined || body.reason === ""
            ? null
            : text(body.reason, "reason", { max: 2000 });

    const { error } = await ctx.principal.supabase.rpc("teacher_grade_submission", {
        p_submission_id: submissionId,
        p_rubric: rubric,
        p_manual_score: manualScore,
        p_feedback: feedback,
        p_decision: decision,
        p_reason: reason,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}

/* ---------------------------------------------------------------- 注册 Key */

interface RegistrationKeyRow {
    id: string;
    class_id: string;
    class_name: string;
    code: string;
    max_uses: number;
    used_count: number;
    expires_at: string | null;
    revoked_at: string | null;
    created_at: string;
}

const KEY_ALPHABET = Array.from({ length: 26 }, (_, index) => String.fromCharCode(65 + index))
    .filter((letter) => letter !== "I" && letter !== "O")
    .concat(["2", "3", "4", "5", "6", "7", "8", "9"])
    .join("");

function generateRegistrationCode(): string {
    let code = "";
    for (let index = 0; index < 8; index += 1) {
        code += KEY_ALPHABET[randomInt(0, KEY_ALPHABET.length)];
    }
    return code;
}

function mapRegistrationKey(row: RegistrationKeyRow): TeacherRegistrationKey {
    return {
        id: row.id,
        classId: row.class_id,
        className: row.class_name,
        code: row.code,
        maxUses: row.max_uses,
        usedCount: row.used_count,
        expiresAt: row.expires_at,
        revokedAt: row.revoked_at,
        createdAt: row.created_at,
    };
}

export async function registrationKeys(ctx: AuthedContext): Promise<TeacherRegistrationKeyList> {
    // Omitting the selector must not reveal codes hidden in a read-only workspace.
    const allowed = ctx.workspace !== undefined || ctx.url.searchParams.has("workspace")
        ? undefined
        : new Set(
              (await workspaces(ctx)).workspaces
                  .filter((target) => target.canCreate)
                  .map((target) => (target.workspaceType === "personal" ? "personal" : `org:${target.organizationId}`))
          );
    const { classes, selected } = await teacherClasses(ctx, allowed);
    if (!classes.length || selected?.entitlement?.readOnly) return { keys: [] };
    const ids = new Set(classes.map((item) => item.id));
    const { data, error } = await ctx.principal.supabase.rpc("teacher_list_registration_keys").in("class_id", [...ids]);
    if (error) throw mapDbError(error);
    return {
        keys: asRows<RegistrationKeyRow>(data)
            .filter((row) => ids.has(row.class_id))
            .map(mapRegistrationKey),
    };
}

export async function createRegistrationKey(ctx: AuthedContext) {
    const body = await ctx.body<{ classId?: unknown; maxUses?: unknown; expiresAt?: unknown }>();
    const classId = uuid(body.classId, "classId");
    await requireClass(ctx, classId);
    const maxUses =
        body.maxUses === undefined || body.maxUses === null
            ? 50
            : num(body.maxUses, "maxUses", { min: 1, max: 500, integer: true });
    const expiresAt = isoOrNull(body.expiresAt, "expiresAt");

    for (let attempt = 0; attempt < 5; attempt += 1) {
        const code = generateRegistrationCode();
        const { data, error } = await ctx.principal.supabase.rpc("teacher_create_registration_key", {
            p_class_id: classId,
            p_code: code,
            p_max_uses: maxUses,
            p_expires_at: expiresAt,
        });
        if (!error) return { keyId: String(data), code };
        if ((error as { code?: string }).code === "23505") continue;
        throw mapDbError(error);
    }
    throw errors.internal("Could not allocate a registration key code");
}

export async function revokeRegistrationKey(ctx: AuthedContext) {
    const keyId = uuid(ctx.params.keyId, "keyId");
    await requireResource(ctx, "registration_keys", keyId);
    const { error } = await ctx.principal.supabase.rpc("teacher_revoke_registration_key", {
        p_key_id: keyId,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}
