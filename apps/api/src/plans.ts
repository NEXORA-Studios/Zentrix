import type { SupabaseClient } from "@supabase/supabase-js";
import type { Plan } from "@zentrix/package-api_client/types";

import { mapPlanRow, type PlanRow } from "./entitlements";
import { asRows, mapDbError } from "./http";

export const PLAN_COLUMNS =
    "code, name, tier, price_monthly_cents, price_yearly_cents, currency, seat_limit, features, is_public";

export async function listPlans(admin: SupabaseClient): Promise<Plan[]> {
    const { data, error } = await admin.from("plans").select(PLAN_COLUMNS).order("code");
    if (error) throw mapDbError(error);
    return asRows<PlanRow>(data).map(mapPlanRow);
}
