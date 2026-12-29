import type { AccountWorkspace, TeacherClassList } from "@zentrix/package-api_client/types";
import { asRows, errors, mapDbError, one } from "../http";
import type { AuthedContext } from "../router";
import { requireWorkspace } from "./workspaces";

export interface AssignedClass {
    id: string;
    name: string;
    timezone: string;
    status: string;
    workspace_type: TeacherClassList["classes"][number]["workspaceType"];
    personal_owner_id: string | null;
    organization_id: string | null;
}

function selection(ctx: AuthedContext) {
    if (ctx.workspace !== undefined) return ctx.workspace;
    const values = ctx.url?.searchParams.getAll("workspace") ?? [];
    if (values.length > 1 || values[0] === "") throw errors.invalid("请选择一个有效的教师工作空间");
    return values[0];
}

export async function teacherSelection(ctx: AuthedContext) {
    const id = selection(ctx);
    return id === undefined ? null : requireWorkspace(ctx, id, "teacher");
}

function writable(workspace: AccountWorkspace) {
    if (workspace.entitlement?.readOnly !== false) throw errors.forbidden("当前教学工作空间只读");
}

// Courses and drafts are account resources, not organization-owned content.
// Author/editor checks remain in RLS and the teacher course RPCs.
export async function courseLibrary(ctx: AuthedContext, write = false) {
    const selected = await teacherSelection(ctx);
    if (selected && selected.kind !== "personal") throw errors.forbidden("请从个人课程库访问课程");
    if (write) writable(selected ?? (await requireWorkspace(ctx, "personal", "teacher")));
}

function classScope(row: AssignedClass, userId: string) {
    if (row.workspace_type === "organization" && row.organization_id && row.personal_owner_id === null)
        return `org:${row.organization_id}`;
    if (
        row.organization_id === null &&
        ((row.workspace_type === "legacy" && row.personal_owner_id === null) ||
            (row.workspace_type === "personal" && row.personal_owner_id === userId))
    )
        return "personal";
    return null;
}

// RLS alone is insufficient for multi-role accounts (student/admin visibility).
async function assignments(ctx: AuthedContext, classId?: string) {
    const { supabase, profile } = ctx.principal;
    const rows: AssignedClass[] = [];
    const size = 100;
    for (let start = 0; ; start += size) {
        const query = supabase
            .from("class_teachers")
            .select(
                "class_id, classes!inner(id, name, timezone, status, ended_at, workspace_type, personal_owner_id, organization_id)"
            )
            .eq("teacher_id", profile.user_id);
        if (classId) query.eq("class_id", classId);
        const { data, error } = await query.order("class_id").range(start, start + size - 1);
        if (error) throw mapDbError(error);
        const page = asRows<{ classes: AssignedClass | AssignedClass[] }>(data);
        for (const item of page) {
            const row = one(item.classes);
            if (row) rows.push(row);
        }
        if (page.length < size) return rows;
    }
}

export async function teacherClasses(ctx: AuthedContext, writableTargets?: Set<string>) {
    const selected = await teacherSelection(ctx);
    const userId = ctx.principal.profile.user_id;
    const scoped = (await assignments(ctx)).flatMap((row) => {
        const scope = classScope(row, userId);
        return scope && (!writableTargets || writableTargets.has(scope)) ? [{ row, scope }] : [];
    });
    if (selected) return { classes: scoped.filter(({ scope }) => scope === selected.id).map(({ row }) => row), selected };

    const organizationIds = [...new Set(scoped.flatMap(({ scope }) => (scope.startsWith("org:") ? [scope.slice(4)] : [])))];
    const active = new Set<string>();
    for (let offset = 0; offset < organizationIds.length; offset += 100) {
        const { data, error } = await ctx.principal
            .admin()
            .from("organization_members")
            .select("organization_id")
            .eq("user_id", userId)
            .is("removed_at", null)
            .in("organization_id", organizationIds.slice(offset, offset + 100));
        if (error) throw mapDbError(error);
        for (const row of data) active.add(`org:${row.organization_id}`);
    }
    // A live subscription is not needed for a class list or historical grading reads.
    return { classes: scoped.filter(({ scope }) => scope === "personal" || active.has(scope)).map(({ row }) => row), selected };
}

export async function requireClass(ctx: AuthedContext, classId: string, write = true) {
    const id = selection(ctx);
    const row = (await assignments(ctx, classId)).find((item) => item.id === classId);
    const actual = row && classScope(row, ctx.principal.profile.user_id);
    if (!actual || (id !== undefined && actual !== id)) throw errors.forbidden("班级不属于当前教学工作空间");
    const workspace = await requireWorkspace(ctx, actual, "teacher");
    if (write) writable(workspace);
}

export async function requireResource(
    ctx: AuthedContext,
    table: "class_course_offerings" | "registration_keys" | "submission_snapshots",
    id: string
) {
    if (table === "submission_snapshots") {
        const { data, error } = await ctx.principal.supabase
            .from(table)
            .select("class_course_offerings!inner(class_id)")
            .eq("id", id)
            .maybeSingle();
        if (error) throw mapDbError(error);
        const offering = one<{ class_id: string }>(data?.class_course_offerings);
        if (!offering?.class_id) throw errors.notFound("Submission not found");
        return requireClass(ctx, offering.class_id);
    }
    // Registration keys are RPC-only. Read only their class binding, never the code.
    const client = table === "registration_keys" ? ctx.principal.admin() : ctx.principal.supabase;
    const { data, error } = await client.from(table).select("class_id").eq("id", id).maybeSingle();
    if (error) throw mapDbError(error);
    if (!data?.class_id) throw errors.notFound("Resource not found");
    return requireClass(ctx, data.class_id);
}

export async function checkCreation(ctx: AuthedContext, target: string) {
    const selected = await teacherSelection(ctx);
    // With no query parameter teacher_create_class still checks the exact body
    // target, subscription and membership under lock in one transaction.
    if (!selected) return;
    if (selected.id !== target) throw errors.forbidden("建班目标与当前工作空间不一致");
    writable(selected);
}
