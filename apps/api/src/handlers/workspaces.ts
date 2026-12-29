import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccountWorkspace, AppKey, Entitlement } from "@zentrix/package-api_client/types";
import { authenticate, type Principal } from "../auth";
import {
    personalSeatStats,
    unavailableEntitlement,
    workspaceEntitlement,
    WORKSPACE_SUBSCRIPTION_COLUMNS,
    type WorkspaceSubscription,
} from "../entitlements";
import { errors, mapDbError, uuid } from "../http";
import type { AuthedContext, PublicContext } from "../router";

const batch = 100;
type Page = { data: unknown; error: unknown };

// Each query has a unique final sort key. Page histories independently of
// memberships: one owner can have more than a page of old subscriptions.
async function pages<T>(query: (start: number, end: number) => PromiseLike<Page>): Promise<T[]> {
    const rows: T[] = [];
    for (;;) {
        const { data, error } = await query(rows.length, rows.length + batch - 1);
        if (error) throw error;
        if (!Array.isArray(data)) throw errors.internal("工作空间查询失败");
        rows.push(...data);
        if (data.length < batch) return rows;
    }
}

interface Membership {
    organization_id: string;
    is_manager: boolean;
    organization: { name: string };
}

interface Assignment {
    classroom: { organization_id: string | null; personal_owner_id: string | null; workspace_type: string };
}

async function assignments(admin: SupabaseClient, userId: string, student: boolean, organizationId?: string) {
    return pages<Assignment>((start, end) => {
        const query = admin
            .from(student ? "class_memberships" : "class_teachers")
            .select("classroom:classes!inner(organization_id, personal_owner_id, workspace_type)")
            .eq(student ? "student_id" : "teacher_id", userId);
        if (student) query.is("removed_at", null);
        if (organizationId) query.eq("classroom.organization_id", organizationId);
        return query.order("class_id").range(start, end);
    });
}

function hideSeats(entitlement: Entitlement): Entitlement {
    return { ...entitlement, seatLimit: null, seatsUsed: 0, seatStatsUnavailable: true };
}

async function personal(admin: SupabaseClient, userId: string, classes: Assignment[]): Promise<Entitlement> {
    try {
        // The effective RPC also thaws paused seat owners. Discard its global
        // selection: an organization must never supply the personal grant.
        const owners = new Set(classes.map(({ classroom }) => classroom.personal_owner_id));
        const legacy = classes.some(({ classroom }) => classroom.workspace_type === "legacy");
        const seats = legacy || [...owners].some((id) => id && id !== userId);
        const { error } = await admin.rpc(seats ? "server_effective_subscription" : "server_sync_account_pause", {
            p_user: userId,
        });
        if (error) throw error;
        const own = await pages<WorkspaceSubscription>((start, end) =>
            admin
                .from("subscriptions")
                .select(WORKSPACE_SUBSCRIPTION_COLUMNS)
                .eq("owner_type", "account")
                .eq("owner_id", userId)
                .order("created_at", { ascending: false })
                .order("id", { ascending: false })
                .range(start, end)
        );
        const now = new Date();
        const grant = workspaceEntitlement(own, now);
        if (!seats || !grant.readOnly || grant.status === "unavailable") return personalSeatStats(admin, userId, grant);
        if (legacy) {
            const teachers = await pages<{ teacher_id: string }>((start, end) =>
                admin
                    .from("class_teachers")
                    .select("teacher_id, classroom:classes!inner(class_memberships!inner(student_id))")
                    .eq("classroom.workspace_type", "legacy")
                    .eq("classroom.class_memberships.student_id", userId)
                    .is("classroom.class_memberships.removed_at", null)
                    .order("class_id")
                    .order("teacher_id")
                    .range(start, end)
            );
            for (const row of teachers) owners.add(row.teacher_id);
        }
        const assigned = await pages<WorkspaceSubscription>((start, end) =>
            admin
                .from("subscriptions")
                .select(`${WORKSPACE_SUBSCRIPTION_COLUMNS}, seat:subscription_members!inner(user_id)`)
                .eq("owner_type", "account")
                .eq("seat.user_id", userId)
                .is("seat.removed_at", null)
                .order("created_at", { ascending: false })
                .order("id", { ascending: false })
                .range(start, end)
        );
        const seat = workspaceEntitlement(
            assigned.filter((row) => row.owner_id !== userId && owners.has(row.owner_id)),
            now
        );
        if (!seat.readOnly || grant.status === "unsubscribed") return hideSeats(seat);
        return personalSeatStats(admin, userId, grant);
    } catch (error) {
        console.error("[api] personal workspace entitlement unavailable", error);
        return unavailableEntitlement();
    }
}

async function organizationGrants(admin: SupabaseClient, members: Membership[], adminRole: boolean) {
    const grants = new Map<string, Entitlement>();
    const now = new Date();
    for (let offset = 0; offset < members.length; offset += batch) {
        const group = members.slice(offset, offset + batch);
        const ids = group.map((m) => m.organization_id);
        try {
            const rows = await pages<WorkspaceSubscription>((start, end) =>
                admin
                    .from("subscriptions")
                    .select(WORKSPACE_SUBSCRIPTION_COLUMNS)
                    .eq("owner_type", "organization")
                    .in("owner_id", ids)
                    .order("created_at", { ascending: false })
                    .order("id", { ascending: false })
                    .range(start, end)
            );
            const byOwner = new Map<string, WorkspaceSubscription[]>();
            for (const row of rows) {
                const history = byOwner.get(row.owner_id) ?? [];
                history.push(row);
                byOwner.set(row.owner_id, history);
            }
            for (const id of ids) grants.set(id, hideSeats(workspaceEntitlement(byOwner.get(id) ?? [], now)));
        } catch (error) {
            console.error("[api] organization workspace entitlements unavailable", error);
            for (const id of ids) grants.set(id, hideSeats(unavailableEntitlement()));
            continue;
        }
        const managed = group.filter((m) => adminRole && m.is_manager).map((m) => m.organization_id);
        if (!managed.length) continue;
        try {
            type Stats = { id: string; seat_limit: number | null; active_members: { count: number }[] };
            const stats = await pages<Stats>((start, end) =>
                admin
                    .from("organizations")
                    .select("id, seat_limit, active_members:organization_members(count)")
                    .in("id", managed)
                    .is("active_members.removed_at", null)
                    .order("id")
                    .range(start, end)
            );
            for (const row of stats) {
                const grant = grants.get(row.id);
                const used = row.active_members?.[0]?.count;
                if (grant && managed.includes(row.id) && used != null && row.seat_limit !== undefined) {
                    grants.set(row.id, { ...grant, seatLimit: row.seat_limit, seatsUsed: used, seatStatsUnavailable: false });
                }
            }
        } catch (error) {
            console.error("[api] workspace seats unavailable", error);
        }
    }
    return grants;
}

async function list(principal: Principal, id?: string, portal?: AppKey): Promise<AccountWorkspace[]> {
    const { user_id: userId, roles } = principal.profile;
    const admin = principal.admin();
    const workspaces: AccountWorkspace[] = [];
    const includePersonal = !id || id === "personal";
    const includeOrganizations = !id || id.startsWith("org:");
    const orgId = id?.startsWith("org:") ? id.slice(4) : undefined;
    const [members, learning, teaching] = await Promise.all([
        includeOrganizations
            ? pages<Membership>((start, end) => {
                  const query = admin
                      .from("organization_members")
                      .select("organization_id, is_manager, organization:organizations!inner(name)")
                      .eq("user_id", userId)
                      .is("removed_at", null);
                  if (orgId) query.eq("organization_id", orgId);
                  return query.order("organization_id").range(start, end);
              })
            : [],
        roles.includes("student") && (includeOrganizations || (includePersonal && portal !== "teacher"))
            ? assignments(admin, userId, true, orgId)
            : [],
        includeOrganizations && roles.includes("teacher") ? assignments(admin, userId, false, orgId) : [],
    ]).catch((error) => {
        throw mapDbError(error);
    });
    if (includePersonal) {
        // Personal and legacy learning/teaching remain accessible even when
        // there is no current class, e.g. to read historical work.
        const portals = (["student", "teacher"] as const).filter((role) => roles.includes(role));
        workspaces.push({
            id: "personal",
            kind: "personal",
            name: "个人工作空间",
            portals,
            entitlement: await personal(admin, userId, learning),
            isManager: false,
        });
    }
    const studying = new Set(learning.map(({ classroom }) => classroom.organization_id));
    const assigned = new Set(teaching.map(({ classroom }) => classroom.organization_id));
    const grants = await organizationGrants(admin, members, roles.includes("admin"));
    for (const { organization_id: org, organization, is_manager: isManager } of members) {
        const entitlement = grants.get(org) ?? unavailableEntitlement();
        const portals: AppKey[] = [];
        if (roles.includes("student") && studying.has(org)) portals.push("student");
        if (roles.includes("teacher") && (assigned.has(org) || !entitlement.readOnly)) portals.push("teacher");
        if (roles.includes("admin") && isManager) portals.push("admin");
        workspaces.push({ id: `org:${org}`, kind: "organization", name: organization.name, portals, entitlement, isManager });
    }
    if ((!id || id === "platform") && roles.includes("console")) {
        workspaces.push({
            id: "platform",
            kind: "platform",
            name: "平台运维",
            portals: ["console"],
            entitlement: null,
            isManager: false,
        });
    }
    return workspaces;
}

export async function directory(ctx: PublicContext) {
    return { workspaces: await list(await authenticate(ctx.request)) };
}

export async function requireWorkspace(ctx: AuthedContext, id: string, portal: AppKey): Promise<AccountWorkspace> {
    if (typeof id !== "string" || (id !== "personal" && id !== "platform" && !id.startsWith("org:"))) {
        throw errors.invalid("无效的工作空间");
    }
    if (id.startsWith("org:")) uuid(id.slice(4), "organizationId");
    const workspace = (await list(ctx.principal, id, portal)).find((item) => item.id === id);
    if (!workspace?.portals.includes(portal)) throw errors.forbidden("当前身份无权进入该工作空间");
    return workspace;
}
