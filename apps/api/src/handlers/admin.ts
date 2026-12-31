import type {
    AdminClassList,
    AdminCourseList,
    AdminOverview,
    AdminRuntime,
    AdminSettings,
    AdminUserList,
    AdminVersionDetail,
    AuditEvent,
    CreateUserResult,
    CsvImportResult,
    CsvPreviewResult,
    Role,
} from "@zentrix/package-api_client/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAccount, importAccounts, markExisting, markOrganizations, normalizeCsv } from "../csv";
import { asRows, bool, errors, list, mapDbError, one, optionalText, optionalUuid, rawText, text, uuid } from "../http";
import { collectPages, pageRequest, paginationMeta } from "../pagination";
import { generateTemporaryPassword } from "../passwords";
import type { AuthedContext } from "../router";
import { assertFeature } from "../entitlements";
import { resolveExecutionJobLimit } from "../runtime-limits";

interface RawAuditEvent {
    id: string;
    actor_id: string | null;
    action: string;
    object_type: string;
    object_id: string | null;
    result: string;
    reason: string | null;
    created_at: string;
}

async function actorNames(admin: SupabaseClient, ids: (string | null)[]): Promise<Map<string, string>> {
    const unique = [...new Set(ids.filter((value): value is string => Boolean(value)))];
    if (!unique.length) return new Map();
    const { data } = await admin.from("profiles").select("user_id, display_name, username").in("user_id", unique);
    return new Map(
        asRows<{ user_id: string; display_name: string | null; username: string }>(data).map((row) => [
            row.user_id,
            row.display_name || row.username,
        ])
    );
}

function mapAuditEvents(rows: RawAuditEvent[], names: Map<string, string>): AuditEvent[] {
    return rows.map((row) => ({
        id: row.id,
        actorId: row.actor_id,
        actorName: row.actor_id ? (names.get(row.actor_id) ?? null) : null,
        action: row.action,
        objectType: row.object_type,
        objectId: row.object_id,
        result: row.result,
        reason: row.reason,
        createdAt: row.created_at,
    }));
}

async function requireFeature(ctx: AuthedContext, feature: string): Promise<void> {
    const roles = ctx.principal.profile.roles ?? [ctx.principal.profile.role];
    if (roles.includes("console")) return;
    await assertFeature(ctx.principal.admin(), ctx.principal.profile.user_id, feature);
}

/* ---------------------------------------------------------------- 读接口 */

export async function overview(ctx: AuthedContext): Promise<AdminOverview> {
    const admin = ctx.principal.admin();
    const [students, teachers, classes, reviews, nodes, queue, events, jobLimitSetting] = await Promise.all([
        admin.from("profiles").select("user_id", { count: "exact", head: true }).eq("role", "student").eq("status", "active"),
        admin.from("profiles").select("user_id", { count: "exact", head: true }).eq("role", "teacher").eq("status", "active"),
        admin.from("classes").select("id", { count: "exact", head: true }).eq("status", "active"),
        admin.from("course_versions").select("id", { count: "exact", head: true }).eq("status", "in_review"),
        admin
            .from("execution_nodes")
            .select("node_key, display_name, status, active_tests, last_heartbeat_at")
            .order("display_name"),
        admin
            .from("submission_snapshots")
            .select("id, status, created_at, class_course_offerings!inner(name)")
            .in("status", ["queued", "running", "system_failure"])
            .order("created_at", { ascending: false })
            .limit(5),
        admin
            .from("audit_events")
            .select("id, actor_id, action, object_type, object_id, result, reason, created_at")
            .order("created_at", { ascending: false })
            .limit(5),
        admin
            .from("runtime_settings")
            .select("setting_value")
            .eq("setting_key", "execution.concurrent_job_limit")
            .maybeSingle(),
    ]);

    const nodeRows = asRows<{ status: string; active_tests: number | null }>(nodes.data);
    const healthyNodes = nodeRows.filter((node) => node.status === "healthy").length;
    const queueRows = asRows<{ id: string; status: string; created_at: string; class_course_offerings: unknown }>(queue.data);
    const jobLimit = resolveExecutionJobLimit((jobLimitSetting.data as { setting_value?: unknown } | null)?.setting_value);
    const activeTests = nodeRows.reduce((sum, node) => sum + (node.active_tests ?? 0), 0);
    const eventRows = asRows<RawAuditEvent>(events.data);
    const names = await actorNames(
        admin,
        eventRows.map((row) => row.actor_id)
    );

    return {
        metrics: {
            students: students.count ?? 0,
            teachers: teachers.count ?? 0,
            classes: classes.count ?? 0,
            review: reviews.count ?? 0,
        },
        services: [
            { name: "database", status: "healthy", note: "admin query completed" },
            {
                name: "execution",
                status: nodeRows.length === 0 ? "unavailable" : healthyNodes === nodeRows.length ? "healthy" : "degraded",
                note: `${jobLimit} concurrent jobs`,
            },
            {
                name: "queue",
                status: queueRows.some((row) => row.status === "running") ? "healthy" : "unavailable",
                note: `${queueRows.filter((row) => row.status === "queued" || row.status === "running").length} pending`,
            },
        ],
        activeTests,
        queue: queueRows.map((row) => ({
            id: row.id,
            status: row.status,
            offeringName: one(row.class_course_offerings as { name?: string } | { name?: string }[] | null)?.name ?? null,
            createdAt: row.created_at,
        })),
        recentEvents: mapAuditEvents(eventRows, names),
    };
}

export async function users(ctx: AuthedContext): Promise<AdminUserList> {
    const admin = ctx.principal.admin();
    const query = (ctx.url.searchParams.get("q") ?? "").trim().slice(0, 80);
    const rawRole = ctx.url.searchParams.get("role");
    const role: Role | undefined =
        rawRole === "student" || rawRole === "teacher" || rawRole === "admin" || rawRole === "console" ? rawRole : undefined;
    const page = pageRequest(ctx.url);

    let profileQuery = admin
        .from("profiles")
        .select("user_id, username, display_name, role, status, created_at", { count: "exact" })
        .order("created_at", { ascending: false })
        .order("user_id")
        .range(page.offset, page.offset + page.pageSize - 1);
    if (query) profileQuery = profileQuery.or(`username.ilike.%${query}%,display_name.ilike.%${query}%`);
    if (role) profileQuery = profileQuery.eq("role", role);

    const [profileResult, students, teachers, roleResult] = await Promise.all([
        profileQuery,
        collectPages<{ user_id: string; display_name: string | null; username: string }>((from, to) =>
            admin
                .from("profiles")
                .select("user_id, display_name, username")
                .eq("role", "student")
                .eq("status", "active")
                .order("user_id")
                .range(from, to)
        ),
        collectPages<{ user_id: string; display_name: string | null; username: string }>((from, to) =>
            admin
                .from("profiles")
                .select("user_id, display_name, username")
                .eq("role", "teacher")
                .eq("status", "active")
                .order("user_id")
                .range(from, to)
        ),
        collectPages<{ user_id: string; role: string }>((from, to) =>
            admin.from("user_roles").select("user_id, role").order("user_id").range(from, to)
        ),
    ]);
    if (profileResult.error) throw mapDbError(profileResult.error);

    const rolesByUser = new Map<string, Role[]>();
    for (const row of roleResult) {
        const current = rolesByUser.get(row.user_id) ?? [];
        if (!current.includes(row.role as Role)) current.push(row.role as Role);
        rolesByUser.set(row.user_id, current);
    }

    const countFor = async (target: Role) => {
        let countQuery = admin
            .from("profiles")
            .select("user_id", { count: "exact", head: true })
            .eq("role", target);
        if (query) countQuery = countQuery.or(`username.ilike.%${query}%,display_name.ilike.%${query}%`);
        const { count, error } = await countQuery;
        if (error) throw mapDbError(error);
        return count ?? 0;
    };
    const roleCountResults = await Promise.all(
        (["student", "teacher", "admin", "console"] as const).map(countFor)
    );
    const [studentCount, teacherCount, adminCount, consoleCount] = roleCountResults.map((count) => count ?? 0);

    const name = (row: { display_name: string | null; username: string }) => row.display_name || row.username;
    return {
        users: asRows<{
            user_id: string;
            username: string;
            display_name: string;
            role: string;
            status: string;
            created_at: string;
        }>(profileResult.data).map((row) => ({
            userId: row.user_id,
            username: row.username,
            displayName: row.display_name,
            role: row.role as AdminUserList["users"][number]["role"],
            roles: rolesByUser.get(row.user_id) ?? [row.role as Role],
            status: row.status as AdminUserList["users"][number]["status"],
            createdAt: row.created_at,
        })),
        students: students.map((row) => ({ userId: row.user_id, name: name(row) })),
        teachers: teachers.map((row) => ({ userId: row.user_id, name: name(row) })),
        pagination: paginationMeta(page, profileResult.count),
        roleCounts: {
            student: studentCount ?? 0,
            teacher: teacherCount ?? 0,
            admin: adminCount ?? 0,
            console: consoleCount ?? 0,
        },
    };
}

// Query granted roles, not the primary role or the paginated user-management list.
async function classCreationTeachers(admin: SupabaseClient) {
    const { data, error } = await admin
        .from("profiles")
        .select(
            "user_id, username, display_name, user_roles!user_roles_user_id_fkey!inner(role), memberships:organization_members!organization_members_user_id_fkey(organization_id, organization:organizations!inner(name))"
        )
        .eq("status", "active")
        .eq("user_roles.role", "teacher")
        .is("memberships.removed_at", null)
        .order("username");
    if (error) throw mapDbError(error);
    return asRows<{
        user_id: string;
        username: string;
        display_name: string | null;
        memberships: { organization_id: string; organization: { name: string } }[];
    }>(data).map((teacher) => ({
        userId: teacher.user_id,
        name: teacher.display_name ? `${teacher.display_name}（${teacher.username}）` : teacher.username,
        organizations: teacher.memberships.map((m) => ({ id: m.organization_id, name: m.organization.name })),
    }));
}

export async function classes(ctx: AuthedContext) {
    const admin = ctx.principal.admin();
    const classId = ctx.url.searchParams.get("classId");
    const page = pageRequest(ctx.url);
    let classQuery = admin
        .from("classes")
        .select(
            "id, name, timezone, status, created_at, workspace_type, personal_owner_id, organization_id, organization:organizations(name)",
            { count: "exact" }
        )
        .order("created_at", { ascending: false })
        .order("id")
        .range(page.offset, page.offset + page.pageSize - 1);
    if (classId) classQuery = classQuery.eq("id", uuid(classId, "classId"));
    const [classResult, creationTeachers] = await Promise.all([
        classQuery,
        ctx.url.searchParams.get("includeCreationTeachers") === "true" ? classCreationTeachers(admin) : undefined,
    ]);
    if (classResult.error) throw mapDbError(classResult.error);
    const classRows = asRows<{
        id: string;
        name: string;
        timezone: string;
        status: string;
        created_at: string;
        workspace_type: "legacy" | "personal" | "organization";
        personal_owner_id: string | null;
        organization_id: string | null;
        organization: { name: string } | null;
    }>(classResult.data);
    const classIds = classRows.map((row) => row.id);
    const [membershipResult, teacherResult] = await Promise.all([
        classIds.length
            ? admin.from("class_memberships").select("class_id, student_id, assigned_at").in("class_id", classIds).is("removed_at", null)
            : Promise.resolve({ data: [], error: null }),
        classIds.length
            ? admin.from("class_teachers").select("class_id, teacher_id, assigned_at").in("class_id", classIds)
            : Promise.resolve({ data: [], error: null }),
    ]);
    if (membershipResult.error) throw mapDbError(membershipResult.error);
    if (teacherResult.error) throw mapDbError(teacherResult.error);

    const memberships = asRows<{ class_id: string; student_id: string; assigned_at: string }>(membershipResult.data);
    const teachers = asRows<{ class_id: string; teacher_id: string; assigned_at: string }>(teacherResult.data);
    const owners = classRows.flatMap((row) => (row.personal_owner_id ? [row.personal_owner_id] : []));
    const memberIds = [
        ...new Set([...owners, ...memberships.map((item) => item.student_id), ...teachers.map((item) => item.teacher_id)]),
    ];
    const profileResult = memberIds.length
        ? await admin.from("profiles").select("user_id, username, display_name").in("user_id", memberIds)
        : { data: [], error: null };
    if (profileResult.error) throw mapDbError(profileResult.error);
    const profiles = new Map(
        asRows<{ user_id: string; username: string; display_name: string | null }>(profileResult.data).map((profile) => [
            profile.user_id,
            profile,
        ])
    );
    const member = (userId: string, role: "student" | "teacher", assignedAt: string) => {
        const profile = profiles.get(userId);
        if (!profile) return null;
        return {
            userId,
            username: profile.username,
            displayName: profile.display_name || profile.username,
            role,
            assignedAt,
        };
    };

    return {
        creationTeachers,
        classes: classRows.map((row) => {
            const owner = row.personal_owner_id ? profiles.get(row.personal_owner_id) : null;
            const classMemberships = memberships.filter((item) => item.class_id === row.id);
            const classTeachers = teachers.filter((item) => item.class_id === row.id);
            return {
                id: row.id,
                name: row.name,
                timezone: row.timezone,
                status: row.status,
                createdAt: row.created_at,
                workspaceType: row.workspace_type,
                personalOwnerId: row.personal_owner_id,
                organizationId: row.organization_id,
                workspaceName: row.organization?.name ?? owner?.username ?? row.personal_owner_id ?? row.organization_id,
                studentIds: classMemberships.map((item) => item.student_id),
                teacherIds: classTeachers.map((item) => item.teacher_id),
                members: [
                    ...classMemberships
                        .map((item) => member(item.student_id, "student", item.assigned_at))
                        .filter((item): item is NonNullable<typeof item> => Boolean(item)),
                    ...classTeachers
                        .map((item) => member(item.teacher_id, "teacher", item.assigned_at))
                        .filter((item): item is NonNullable<typeof item> => Boolean(item)),
                ].sort((left, right) => left.displayName.localeCompare(right.displayName, "zh-CN")),
            };
        }) satisfies AdminClassList["classes"],
        pagination: paginationMeta(page, classResult.count),
    };
}

export async function courses(ctx: AuthedContext): Promise<AdminCourseList> {
    await requireFeature(ctx, "course_review");
    const admin = ctx.principal.admin();
    const page = pageRequest(ctx.url, { defaultPageSize: 25 });
    const reviewPage = pageRequest(ctx.url, {
        pageParam: "reviewPage",
        pageSizeParam: "reviewPageSize",
        defaultPageSize: 25,
    });
    const versionColumns = "id, course_id, version_number, status, title, created_by, created_at, published_at";
    const [versionResult, reviewResult] = await Promise.all([
        admin
            .from("course_versions")
            .select(versionColumns, { count: "exact" })
            .order("created_at", { ascending: false })
            .order("id")
            .range(page.offset, page.offset + page.pageSize - 1),
        admin
            .from("course_versions")
            .select(versionColumns, { count: "exact" })
            .eq("status", "in_review")
            .order("created_at", { ascending: false })
            .order("id")
            .range(reviewPage.offset, reviewPage.offset + reviewPage.pageSize - 1),
    ]);
    if (versionResult.error) throw mapDbError(versionResult.error);
    if (reviewResult.error) throw mapDbError(reviewResult.error);

    type VersionRow = {
        id: string;
        course_id: string;
        version_number: number;
        status: string;
        title: string;
        created_by: string;
        created_at: string;
    };
    const versions = asRows<VersionRow>(versionResult.data);
    const reviewVersions = asRows<VersionRow>(reviewResult.data);
    const allVersions = [...new Map([...versions, ...reviewVersions].map((version) => [version.id, version])).values()];
    const courseIds = [...new Set(allVersions.map((version) => version.course_id))];
    const versionIds = allVersions.map((version) => version.id);
    const [courseResult, offeringResult] = await Promise.all([
        courseIds.length
            ? admin.from("courses").select("id, slug, title, status").in("id", courseIds)
            : Promise.resolve({ data: [], error: null }),
        versionIds.length
            ? collectPages<{ course_version_id: string }>((from, to) =>
                  admin
                      .from("class_course_offerings")
                      .select("course_version_id")
                      .in("course_version_id", versionIds)
                      .order("id")
                      .range(from, to)
              )
            : Promise.resolve([]),
    ]);
    if (courseResult.error) throw mapDbError(courseResult.error);

    const courseRows = asRows<{ id: string; slug: string; title: string; status: string }>(courseResult.data);
    const offeringRows = Array.isArray(offeringResult) ? offeringResult : [];
    const names = await actorNames(
        admin,
        allVersions.map((version) => version.created_by)
    );
    const courseById = new Map(courseRows.map((course) => [course.id, course]));
    const offeringCounts = new Map<string, number>();
    for (const offering of offeringRows) {
        offeringCounts.set(offering.course_version_id, (offeringCounts.get(offering.course_version_id) ?? 0) + 1);
    }

    const mapVersion = (version: VersionRow) => {
        const course = courseById.get(version.course_id);
        return {
            courseId: version.course_id,
            title: course?.title ?? version.title,
            slug: course?.slug ?? "",
            status: course?.status ?? "unknown",
            versionId: version.id,
            versionNumber: version.version_number,
            versionStatus: version.status,
            versionTitle: version.title,
            ownerName: names.get(version.created_by) ?? "—",
            createdAt: version.created_at,
            offeringCount: offeringCounts.get(version.id) ?? 0,
        };
    };

    return {
        reviewQueue: reviewVersions.map((version) => ({
            versionId: version.id,
            courseId: version.course_id,
            courseTitle: courseById.get(version.course_id)?.title ?? version.title,
            versionNumber: version.version_number,
            ownerName: names.get(version.created_by) ?? "—",
            createdAt: version.created_at,
        })),
        courses: versions.map(mapVersion),
        pagination: paginationMeta(page, versionResult.count),
        reviewPagination: paginationMeta(reviewPage, reviewResult.count),
    };
}

export async function version(ctx: AuthedContext): Promise<AdminVersionDetail> {
    await requireFeature(ctx, "course_review");
    const versionId = uuid(ctx.params.versionId, "versionId");
    const admin = ctx.principal.admin();

    const { data: versionData, error } = await admin
        .from("course_versions")
        .select("id, course_id, version_number, status, title, description, created_by, created_at, published_at")
        .eq("id", versionId)
        .maybeSingle();
    if (error) throw mapDbError(error);
    const versionRow = versionData as {
        id: string;
        course_id: string;
        version_number: number;
        status: string;
        title: string;
        description: string;
        created_by: string;
        created_at: string;
        published_at: string | null;
    } | null;
    if (!versionRow) throw errors.notFound("Version not found");

    const [courseResult, lessonResult, taskResult, offeringResult, eventResult] = await Promise.all([
        admin.from("courses").select("id, title, slug, status").eq("id", versionRow.course_id).maybeSingle(),
        admin
            .from("lessons")
            .select("id, slug, title, content_markdown, position, required, available_from")
            .eq("course_version_id", versionId)
            .order("position"),
        admin
            .from("tasks")
            .select(
                "id, slug, title, instructions_markdown, position, required, environment_key, notebook_template, test_config, grading_rubric, available_from, due_at"
            )
            .eq("course_version_id", versionId)
            .order("position"),
        admin
            .from("class_course_offerings")
            .select("id, name, status, timezone, classes!inner(name)")
            .eq("course_version_id", versionId),
        admin
            .from("audit_events")
            .select("id, actor_id, action, object_type, object_id, result, reason, created_at")
            .eq("object_id", versionId)
            .order("created_at", { ascending: false })
            .limit(30),
    ]);

    const lessons = asRows<{
        id: string;
        slug: string;
        title: string;
        content_markdown: string;
        position: number;
        required: boolean;
        available_from: string | null;
    }>(lessonResult.data);
    const lessonIds = lessons.map((lesson) => lesson.id);

    const [checkResult, questionResult] = await Promise.all([
        lessonIds.length
            ? admin.from("lesson_checks").select("id, lesson_id, title, passing_score").in("lesson_id", lessonIds)
            : Promise.resolve({
                  data: [] as { id: string; lesson_id: string; title: string; passing_score: number }[],
                  error: null,
              }),
        admin
            .from("assessment_questions")
            .select("id, check_id, kind, prompt_markdown, options, points, position, correct_answer, test_config"),
    ]);

    const checks = asRows<{ id: string; lesson_id: string; title: string; passing_score: number }>(checkResult.data);
    const questions = asRows<{
        id: string;
        check_id: string;
        kind: string;
        prompt_markdown: string;
        options: { id: string; label: string }[];
        points: number;
        position: number;
        correct_answer: unknown;
        test_config: unknown;
    }>(questionResult.data);

    const events = asRows<RawAuditEvent>(eventResult.data);
    const names = await actorNames(admin, [versionRow.created_by, ...events.map((event) => event.actor_id)]);

    await auditVersionView(admin, versionId);

    return {
        course: (courseResult.data as { id: string; title: string; slug: string; status: string } | null) ?? {
            id: versionRow.course_id,
            title: versionRow.title,
            slug: "",
            status: "unknown",
        },
        version: {
            id: versionRow.id,
            versionNumber: versionRow.version_number,
            status: versionRow.status,
            title: versionRow.title,
            description: versionRow.description,
            ownerName: names.get(versionRow.created_by) ?? "—",
            createdAt: versionRow.created_at,
            publishedAt: versionRow.published_at,
        },
        lessons: lessons.map((lesson) => {
            const check = checks.find((item) => item.lesson_id === lesson.id);
            return {
                id: lesson.id,
                title: lesson.title,
                slug: lesson.slug,
                position: lesson.position,
                required: lesson.required,
                availableFrom: lesson.available_from,
                contentMarkdown: lesson.content_markdown,
                check: check
                    ? {
                          id: check.id,
                          title: check.title,
                          passingScore: check.passing_score,
                          questions: questions
                              .filter((question) => question.check_id === check.id)
                              .sort((a, b) => a.position - b.position)
                              .map((question) => ({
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
            };
        }),
        tasks: asRows<{
            id: string;
            slug: string;
            title: string;
            instructions_markdown: string;
            position: number;
            required: boolean;
            environment_key: string | null;
            notebook_template: unknown;
            test_config: unknown;
            grading_rubric: unknown;
            available_from: string | null;
            due_at: string | null;
        }>(taskResult.data).map((task) => ({
            id: task.id,
            title: task.title,
            slug: task.slug,
            instructionsMarkdown: task.instructions_markdown,
            position: task.position,
            required: task.required,
            environmentKey: task.environment_key,
            notebookTemplate: task.notebook_template,
            testConfig: task.test_config,
            gradingRubric: task.grading_rubric,
            availableFrom: task.available_from,
            dueAt: task.due_at,
        })),
        offerings: asRows<{ id: string; name: string; status: string; timezone: string; classes: unknown }>(
            offeringResult.data
        ).map((offering) => ({
            id: offering.id,
            name: offering.name,
            className: one(offering.classes as { name?: string } | { name?: string }[] | null)?.name ?? "—",
            timezone: offering.timezone,
            status: offering.status,
        })),
        events: mapAuditEvents(events, names),
    };
}

/** 管理员查看草稿/提交内容时记录审计；60 秒内同人去重，避免刷新刷屏。 */
async function auditVersionView(admin: SupabaseClient, versionId: string) {
    const since = new Date(Date.now() - 60_000).toISOString();
    const { data: existing } = await admin
        .from("audit_events")
        .select("id")
        .eq("action", "course_version_viewed")
        .eq("object_type", "course_version")
        .eq("object_id", versionId)
        .gte("created_at", since)
        .limit(1);
    if ((existing ?? []).length) return;
    await admin.from("audit_events").insert({
        action: "course_version_viewed",
        object_type: "course_version",
        object_id: versionId,
        result: "success",
    });
}

export async function runtime(ctx: AuthedContext): Promise<AdminRuntime> {
    const admin = ctx.principal.admin();
    const [environmentResult, nodeResult, queueResult, settingResult] = await Promise.all([
        admin
            .from("managed_environments")
            .select(
                "environment_key, display_name, category, python_version, image_digest, dependency_lock, status, created_at, retired_at"
            )
            .order("created_at", { ascending: false }),
        admin
            .from("execution_nodes")
            .select(
                "node_key, display_name, status, cpu_used, cpu_capacity, memory_used_mib, memory_capacity_mib, active_sessions, active_tests, security_attested, last_heartbeat_at"
            )
            .order("display_name"),
        admin
            .from("submission_snapshots")
            .select("id, status, created_at, class_course_offerings!inner(name)")
            .in("status", ["queued", "running", "system_failure"])
            .order("created_at", { ascending: true })
            .limit(100),
        admin.from("runtime_settings").select("setting_key, setting_value, description, updated_at").order("setting_key"),
    ]);
    if (environmentResult.error) throw mapDbError(environmentResult.error);

    const settings = asRows<{ setting_key: string; setting_value: unknown; description: string | null; updated_at: string }>(
        settingResult.data
    );
    return {
        environments: asRows<{
            environment_key: string;
            display_name: string;
            category: string;
            python_version: string;
            image_digest: string;
            dependency_lock: unknown;
            status: string;
            created_at: string;
            retired_at: string | null;
        }>(environmentResult.data).map((row) => ({
            environmentKey: row.environment_key,
            displayName: row.display_name,
            category: row.category,
            pythonVersion: row.python_version,
            imageDigest: row.image_digest,
            dependencyLock: row.dependency_lock,
            status: row.status,
            createdAt: row.created_at,
            retiredAt: row.retired_at,
        })),
        nodes: asRows<{
            node_key: string;
            display_name: string;
            status: string;
            cpu_used: number | null;
            cpu_capacity: number | null;
            memory_used_mib: number | null;
            memory_capacity_mib: number | null;
            active_sessions: number | null;
            active_tests: number | null;
            security_attested: boolean;
            last_heartbeat_at: string | null;
        }>(nodeResult.data).map((row) => ({
            nodeKey: row.node_key,
            displayName: row.display_name,
            status: row.status,
            cpuUsed: row.cpu_used,
            cpuCapacity: row.cpu_capacity,
            memoryUsedMib: row.memory_used_mib,
            memoryCapacityMib: row.memory_capacity_mib,
            activeSessions: row.active_sessions,
            activeTests: row.active_tests,
            securityAttested: row.security_attested,
            lastHeartbeatAt: row.last_heartbeat_at,
        })),
        queue: asRows<{ id: string; status: string; created_at: string; class_course_offerings: unknown }>(
            queueResult.data
        ).map((row) => ({
            id: row.id,
            status: row.status,
            offeringName: one(row.class_course_offerings as { name?: string } | { name?: string }[] | null)?.name ?? null,
            createdAt: row.created_at,
        })),
        settings: settings.map((setting) => ({
            key: setting.setting_key,
            value: setting.setting_value,
            description: setting.description,
            updatedAt: setting.updated_at,
        })),
        jobLimit: resolveExecutionJobLimit(
            settings.find((setting) => setting.setting_key === "execution.concurrent_job_limit")?.setting_value
        ),
    };
}

export async function settings(ctx: AuthedContext): Promise<AdminSettings> {
    await requireFeature(ctx, "audit_log");
    const admin = ctx.principal.admin();
    const [settingResult, eventResult] = await Promise.all([
        admin
            .from("runtime_settings")
            .select("setting_key, setting_value, description, updated_by, updated_at")
            .order("setting_key"),
        admin
            .from("audit_events")
            .select("id, actor_id, action, object_type, object_id, result, reason, created_at")
            .order("created_at", { ascending: false })
            .limit(100),
    ]);
    if (settingResult.error) throw mapDbError(settingResult.error);

    const events = asRows<RawAuditEvent>(eventResult.data);
    const names = await actorNames(
        admin,
        events.map((event) => event.actor_id)
    );
    return {
        settings: asRows<{
            setting_key: string;
            setting_value: unknown;
            description: string | null;
            updated_by: string | null;
            updated_at: string;
        }>(settingResult.data).map((row) => ({
            key: row.setting_key,
            value: row.setting_value,
            description: row.description,
            updatedBy: row.updated_by,
            updatedAt: row.updated_at,
        })),
        events: mapAuditEvents(events, names),
    };
}

/* ---------------------------------------------------------------- 写接口 */

export async function createUser(ctx: AuthedContext): Promise<CreateUserResult> {
    const body = await ctx.body<{
        mode?: unknown;
        username?: unknown;
        displayName?: unknown;
        email?: unknown;
        role?: unknown;
        organizationId?: unknown;
    }>();
    const mode = body.mode === undefined || body.mode === null || body.mode === "" ? "unified" : body.mode;
    if (mode !== "unified" && mode !== "open") {
        throw errors.invalid("mode must be unified or open");
    }
    const username = text(body.username, "username", { min: 3, max: 40 }).toLowerCase();
    if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
        throw errors.invalid("username may only contain lowercase letters, numbers, dots, underscores and hyphens");
    }
    const displayName = text(body.displayName, "displayName", { min: 1, max: 80 });
    const rawEmail = optionalText(body.email, "email", { max: 254 }).trim().toLowerCase();
    let email: string | null = null;
    if (mode === "open") {
        if (!rawEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(rawEmail) || rawEmail.endsWith("@app.zentrix")) {
            throw errors.invalid("A valid email address is required for open accounts");
        }
        email = rawEmail;
    } else if (rawEmail) {
        throw errors.invalid("Unified accounts do not use an email");
    }
    if (body.role !== "student" && body.role !== "teacher" && body.role !== "admin") {
        throw errors.invalid("role must be student, teacher or admin");
    }
    const role = body.role;
    const organizationId = optionalUuid(body.organizationId, "organizationId");
    if (role === "admin" && !organizationId) {
        throw errors.invalid("organizationId is required when creating an admin account");
    }

    const admin = ctx.principal.admin();
    const { data: existing, error: existingError } = await admin
        .from("profiles")
        .select("user_id")
        .eq("username", username)
        .maybeSingle();
    if (existingError) throw mapDbError(existingError);
    if (existing) throw errors.conflict("Username already exists");
    if (email) {
        const { data: existingEmail, error: existingEmailError } = await admin
            .from("profiles")
            .select("user_id")
            .eq("email", email)
            .maybeSingle();
        if (existingEmailError) throw mapDbError(existingEmailError);
        if (existingEmail) throw errors.conflict("Email already exists");
    }

    const outcome = await createAccount({
        mode,
        username,
        displayName,
        email,
        role,
        organizationId,
        admin,
        supabase: ctx.principal.supabase,
    });
    if (!outcome.ok) {
        if (outcome.stage === "auth") {
            const authError = outcome.error as { code?: string; status?: number; message?: string } | null;
            if (
                authError?.code === "email_exists" ||
                authError?.status === 422 ||
                /already|exists|registered/i.test(authError?.message ?? "")
            ) {
                throw errors.conflict(mode === "open" ? "Email already exists" : "Username already exists");
            }
            throw errors.internal("Account could not be created");
        }
        throw mapDbError(outcome.error);
    }

    return {
        userId: outcome.credential.userId,
        mode,
        username: outcome.credential.username,
        displayName: outcome.credential.displayName,
        email,
        role: role,
        organizationId,
        temporaryPassword: outcome.credential.password,
    };
}

export async function setUserStatus(ctx: AuthedContext) {
    const userId = uuid(ctx.params.userId, "userId");
    const body = await ctx.body<{ status?: unknown; reason?: unknown }>();
    if (body.status !== "active" && body.status !== "disabled") throw errors.invalid("status must be active or disabled");
    const reason = text(body.reason, "reason", { max: 2000 });

    const admin = ctx.principal.admin();
    const { data: target, error: targetError } = await admin
        .from("profiles")
        .select("role")
        .eq("user_id", userId)
        .maybeSingle<{ role: string }>();
    if (targetError) throw mapDbError(targetError);
    if (!target) throw errors.notFound("Account not found");
    const { data: targetRoles, error: targetRolesError } = await admin
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .eq("role", "console");
    if (targetRolesError) throw mapDbError(targetRolesError);
    if (target.role === "console" || (targetRoles ?? []).length > 0) {
        throw errors.forbidden("Platform operators can only reset each other's passwords");
    }

    const { supabase } = ctx.principal;
    const { error } = await supabase.rpc("admin_set_user_status", {
        p_user_id: userId,
        p_status: body.status,
        p_reason: reason,
    });
    if (error) throw mapDbError(error);

    const { error: syncError } = await ctx.principal
        .admin()
        .auth.admin.updateUserById(userId, { ban_duration: body.status === "disabled" ? "876000h" : "none" });
    if (syncError) throw errors.internal("Account status saved but Auth synchronization failed; retry the operation");
    return { status: "ok" as const };
}

export async function setUserRoles(ctx: AuthedContext) {
    const userId = uuid(ctx.params.userId, "userId");
    const body = await ctx.body<{ roles?: unknown; reason?: unknown }>();
    const reason = text(body.reason, "reason", { max: 2000 });
    const rawRoles = list(body.roles, "roles", { min: 1, max: 4 });
    const roles: Role[] = [];
    for (const item of rawRoles) {
        if (item !== "student" && item !== "teacher" && item !== "admin" && item !== "console") {
            throw errors.invalid("roles may only contain student, teacher, admin or console");
        }
        if (!roles.includes(item)) roles.push(item);
    }
    if (!roles.length) throw errors.invalid("At least one role is required");
    if (userId === ctx.principal.profile.user_id) throw errors.forbidden("You cannot change your own roles");

    const { error } = await ctx.principal.admin().rpc("server_set_user_roles", {
        p_actor: ctx.principal.profile.user_id,
        p_user: userId,
        p_roles: roles,
        p_reason: reason,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}

export async function resetPassword(ctx: AuthedContext) {
    const userId = uuid(ctx.params.userId, "userId");
    const body = await ctx.body<{ reason?: unknown }>();
    const reason = text(body.reason, "reason", { max: 2000 });
    if (userId === ctx.principal.profile.user_id) throw errors.invalid("Cannot reset your own password here");

    const temporaryPassword = generateTemporaryPassword();
    const { supabase } = ctx.principal;
    const { error: resetError } = await supabase.rpc("admin_mark_password_reset", { p_user_id: userId, p_reason: reason });
    if (resetError) throw mapDbError(resetError);

    const { error: authError } = await ctx.principal.admin().auth.admin.updateUserById(userId, { password: temporaryPassword });
    if (authError) throw errors.internal("Temporary password could not be set");

    return { temporaryPassword };
}

export async function createClass(ctx: AuthedContext) {
    const body = await ctx.body<Record<string, unknown>>();
    const p_name = text(body.name, "name", { max: 120 });
    const p_timezone = text(body.timezone, "timezone", { max: 64 });
    const { supabase } = ctx.principal;
    // Only the exact original payload may create a legacy class. Never retry a failed workspace RPC.
    if (Object.keys(body).every((key) => key === "name" || key === "timezone")) {
        const { error } = await supabase.rpc("admin_create_class", { p_name, p_timezone });
        if (error) throw mapDbError(error);
        return { status: "ok" as const };
    }
    const teacherId = uuid(body.teacherId, "teacherId");
    if (body.workspaceType !== "personal" && body.workspaceType !== "organization")
        throw errors.invalid("请选择建班工作空间。");
    if (body.workspaceType === "personal" && body.organizationId !== null) throw errors.invalid("个人班级不能指定组织。");
    const organizationId = body.workspaceType === "organization" ? uuid(body.organizationId, "organizationId") : null;
    // The RPC rechecks the teacher, membership and subscription under lock as the Console user.
    const { data, error } = await supabase.rpc("admin_create_class", {
        p_name,
        p_timezone,
        p_teacher_id: teacherId,
        p_workspace_type: body.workspaceType,
        p_organization_id: organizationId,
    });
    if (error?.code === "55000") throw errors.conflict("所选工作空间没有有效授权，请检查订阅或选择其他工作空间。");
    if (error?.code === "42501") throw errors.forbidden("请刷新后检查管理权限、教师状态和组织成员资格。");
    if (error?.code === "22023") throw errors.invalid("请检查班级名称、时区和工作空间。");
    if (error) throw mapDbError(error);
    if (!data) throw errors.internal("未返回班级编号");
    return { status: "ok" as const, classId: String(data) };
}

export async function setMembership(ctx: AuthedContext) {
    const classId = uuid(ctx.params.classId, "classId");
    const body = await ctx.body<{ role?: unknown; userId?: unknown; assign?: unknown; reason?: unknown }>();
    const role = body.role;
    if (role !== "student" && role !== "teacher") throw errors.invalid("role must be student or teacher");
    const userId = uuid(body.userId, "userId");
    const assign = bool(body.assign, "assign");
    const reason = text(body.reason, "reason", { max: 2000 });

    const { supabase } = ctx.principal;
    const { error } =
        role === "teacher"
            ? await supabase.rpc("admin_set_class_teacher", {
                  p_class_id: classId,
                  p_teacher_id: userId,
                  p_assign: assign,
                  p_reason: reason,
              })
            : await supabase.rpc("admin_set_class_member", {
                  p_class_id: classId,
                  p_student_id: userId,
                  p_assign: assign,
                  p_reason: reason,
              });
    if (error?.code === "42501") throw errors.forbidden("请检查管理权限与目标账号的班级归属或组织成员资格。");
    if (error?.code === "P0002") throw errors.notFound(assign ? "班级不存在。" : "班级或该分配记录不存在。");
    if (error?.code === "55000" && assign) {
        throw errors.conflict(
            role === "teacher" ? "班级所在工作空间没有有效授权，暂不能加派教师。" : "暂不能添加学员，请检查班级授权和可用席位。"
        );
    }
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}

export async function previewCsv(ctx: AuthedContext): Promise<CsvPreviewResult> {
    const body = await ctx.body<{ csvText?: unknown }>();
    const csvText = rawText(body.csvText, "csvText", { max: 2 * 1024 * 1024 });
    const rows = await markOrganizations(
        ctx.principal.admin(),
        await markExisting(ctx.principal.admin(), normalizeCsv(csvText))
    );
    return { rows };
}

export async function importCsv(ctx: AuthedContext): Promise<CsvImportResult> {
    const body = await ctx.body<{ csvText?: unknown }>();
    const csvText = rawText(body.csvText, "csvText", { max: 2 * 1024 * 1024 });
    const rows = await markOrganizations(
        ctx.principal.admin(),
        await markExisting(ctx.principal.admin(), normalizeCsv(csvText))
    );
    return importAccounts({ rows, admin: ctx.principal.admin(), supabase: ctx.principal.supabase });
}

export async function reviewCourse(ctx: AuthedContext) {
    await requireFeature(ctx, "course_review");
    const versionId = uuid(ctx.params.versionId, "versionId");
    const body = await ctx.body<{ action?: unknown; reason?: unknown }>();
    if (body.action !== "approve" && body.action !== "return") throw errors.invalid("action must be approve or return");
    const reason = optionalText(body.reason, "reason", { max: 2000 });
    if (body.action === "return" && !reason) throw errors.invalid("reason is required when returning a version");

    const { error } = await ctx.principal.supabase.rpc("admin_review_course", {
        p_version_id: versionId,
        p_action: body.action,
        p_reason: reason || null,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}

export async function setCourseStatus(ctx: AuthedContext) {
    await requireFeature(ctx, "course_review");
    const courseId = uuid(ctx.params.courseId, "courseId");
    const body = await ctx.body<{ status?: unknown; reason?: unknown }>();
    if (body.status !== "published" && body.status !== "withdrawn") {
        throw errors.invalid("status must be published or withdrawn");
    }
    const reason = text(body.reason, "reason", { max: 2000 });

    const { error } = await ctx.principal.supabase.rpc("admin_set_course_status", {
        p_course_id: courseId,
        p_status: body.status,
        p_reason: reason,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}

export async function setOfferingStatus(ctx: AuthedContext) {
    await requireFeature(ctx, "course_review");
    const offeringId = uuid(ctx.params.offeringId, "offeringId");
    const body = await ctx.body<{ status?: unknown; reason?: unknown }>();
    if (body.status !== "active" && body.status !== "disabled") throw errors.invalid("status must be active or disabled");
    const reason = text(body.reason, "reason", { max: 2000 });

    const { error } = await ctx.principal.supabase.rpc("admin_set_offering_status", {
        p_offering_id: offeringId,
        p_status: body.status,
        p_reason: reason,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}

export async function saveEnvironment(ctx: AuthedContext) {
    const body = await ctx.body<{
        environmentKey?: unknown;
        displayName?: unknown;
        category?: unknown;
        pythonVersion?: unknown;
        imageDigest?: unknown;
        dependencyLock?: unknown;
    }>();
    const environmentKey = text(body.environmentKey, "environmentKey", { max: 100 });
    const displayName = text(body.displayName, "displayName", { max: 120 });
    if (body.category !== "python_basic" && body.category !== "data_analysis") {
        throw errors.invalid("category must be python_basic or data_analysis");
    }
    const pythonVersion = optionalText(body.pythonVersion, "pythonVersion", { max: 40 });
    const imageDigest = optionalText(body.imageDigest, "imageDigest", { max: 200 });
    const dependencyLock = optionalText(body.dependencyLock, "dependencyLock", { max: 20000 });

    const { error } = await ctx.principal.supabase.rpc("admin_upsert_environment", {
        p_environment_key: environmentKey,
        p_display_name: displayName,
        p_category: body.category,
        p_python_version: pythonVersion,
        p_image_digest: imageDigest,
        p_dependency_lock: dependencyLock,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}

export async function setEnvironmentStatus(ctx: AuthedContext) {
    const environmentKey = ctx.params.environmentKey ?? "";
    if (!/^[a-z0-9._-]{2,100}$/.test(environmentKey)) throw errors.invalid("Invalid environment key");
    const body = await ctx.body<{ status?: unknown; reason?: unknown }>();
    if (body.status !== "active" && body.status !== "unverified" && body.status !== "retired") {
        throw errors.invalid("status must be active, unverified or retired");
    }
    const reason = text(body.reason, "reason", { max: 2000 });

    const { error } = await ctx.principal.supabase.rpc("admin_set_environment_status", {
        p_environment_key: environmentKey,
        p_status: body.status,
        p_reason: reason,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}

export async function updateRuntimeSetting(ctx: AuthedContext) {
    const body = await ctx.body<{ key?: unknown; value?: unknown; reason?: unknown }>();
    const key = text(body.key, "key", { max: 120 });
    const reason = text(body.reason, "reason", { max: 2000 });
    if (body.value === null || body.value === undefined) throw errors.invalid("value is required");
    const value = body.value;
    const { data: existing, error: lookupError } = await ctx.principal
        .admin()
        .from("runtime_settings")
        .select("setting_key")
        .eq("setting_key", key)
        .maybeSingle();
    if (lookupError) throw mapDbError(lookupError);
    if (!existing) throw errors.notFound("Runtime setting not found");

    const { error } = await ctx.principal.supabase.rpc("admin_update_runtime_setting", {
        p_setting_key: key,
        p_setting_value: value,
        p_reason: reason,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}
