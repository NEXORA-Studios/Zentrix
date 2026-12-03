import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

async function verifyAdministrator() {
    let supabase;
    try {
        supabase = await createClient();
    } catch {
        redirect("/login?status=unavailable");
    }
    const { data: claims, error } = await supabase.auth.getClaims();
    const userId = claims?.claims?.sub;
    if (error || typeof userId !== "string") redirect("/login");
    const { data, error: profileError } = await supabase.rpc("get_my_profile");
    const profile = (Array.isArray(data) ? data[0] : data) as {
        user_id: string;
        username: string;
        display_name: string;
        role: string;
        status: string;
        must_change_password: boolean;
    } | null;
    if (profileError || !profile || profile.user_id !== userId || profile.role !== "admin" || profile.status !== "active")
        redirect("/login?status=wrong-role");
    return { supabase, profile };
}

export async function requireAdmin() {
    const session = await verifyAdministrator();
    if (session.profile.must_change_password) redirect("/change-password");
    return { ...session, admin: createAdminClient() };
}

export async function requireAdminPasswordChange() {
    const session = await verifyAdministrator();
    if (!session.profile.must_change_password) redirect("/");
    return session;
}
