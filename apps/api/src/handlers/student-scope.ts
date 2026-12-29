import type { SupabaseClient } from "@supabase/supabase-js";
import type { Role } from "@zentrix/package-api_client/types";
import { asRows } from "../http";

export interface LearningClassScope {
    id: string;
    workspace_type: string;
    personal_owner_id: string | null;
    organization_id: string | null;
}

export function learningWorkspace(row: LearningClassScope) {
    if (row.workspace_type === "organization" && row.organization_id && row.personal_owner_id === null)
        return `org:${row.organization_id}`;
    if (row.organization_id !== null) return null;
    if (row.workspace_type === "personal" && row.personal_owner_id) return "personal";
    if (row.workspace_type === "legacy" && row.personal_owner_id === null) return "personal";
    return null;
}

export function studentWriteAccess(admin: SupabaseClient, profile: { user_id: string; roles: Role[] }) {
    const userId = profile.user_id;
    const now = new Date().toISOString();
    const cache = new Map<string, Promise<boolean>>();
    const syncs = new Map<string, PromiseLike<{ error: unknown }>>();

    async function live(ownerType: "organization" | "account", ownerId: string, seatRequired = false) {
        if (ownerType === "account") {
            let sync = syncs.get(ownerId);
            if (!sync) {
                sync = Promise.resolve(admin.rpc("server_sync_account_pause", { p_user: ownerId }));
                syncs.set(ownerId, sync);
            }
            const { error } = await sync;
            if (error) throw error;
        }
        const query = admin
            .from("subscriptions")
            .select(seatRequired ? "id, seat:subscription_members!inner(user_id)" : "id")
            .eq("owner_type", ownerType)
            .eq("owner_id", ownerId)
            .in("status", ["active", "trial"])
            .or(`current_period_end.is.null,current_period_end.gt.${now}`);
        if (seatRequired) query.eq("seat.user_id", userId).is("seat.removed_at", null);
        const { data, error } = await query.limit(1);
        if (error) throw error;
        return data.length > 0;
    }

    function grant(ownerType: "organization" | "account", ownerId: string, seatRequired = false) {
        const key = `${ownerType}:${ownerId}:${seatRequired}`;
        let pending = cache.get(key);
        if (!pending) {
            pending = live(ownerType, ownerId, seatRequired).catch((error) => {
                console.error("[api] student class entitlement unavailable", error);
                return false;
            });
            cache.set(key, pending);
        }
        return pending;
    }

    return async (row: LearningClassScope): Promise<boolean> => {
        if (!profile.roles.includes("student")) return false;
        // Current organization membership is enforced when selecting the enrollment.
        if (row.workspace_type === "organization" && row.organization_id) return grant("organization", row.organization_id);
        if (row.workspace_type === "personal" && row.personal_owner_id) {
            return grant("account", row.personal_owner_id, true);
        }
        if (row.workspace_type !== "legacy") return false;

        // Historical classes have no fixed owner: preserve the student's own account grant,
        // or a seat from an assigned teacher of this class (never from another class/org).
        if (await grant("account", userId)) return true;
        for (let start = 0; ; start += 100) {
            const { data, error } = await admin
                .from("class_teachers")
                .select("teacher_id")
                .eq("class_id", row.id)
                .order("teacher_id")
                .range(start, start + 99);
            if (error) {
                console.error("[api] student legacy class teachers unavailable", error);
                return false;
            }
            const teachers = asRows<{ teacher_id: string }>(data);
            for (const { teacher_id } of teachers) if (await grant("account", teacher_id, true)) return true;
            if (teachers.length < 100) return false;
        }
    };
}
