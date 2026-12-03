import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function requireTeacher(options: { allowPasswordChange?: boolean } = {}) {
    let supabase;
    try {
        supabase = await createClient();
    } catch {
        redirect("/login?status=unavailable");
    }

    const { data: claims, error: claimsError } = await supabase.auth.getClaims();
    const userId = claims?.claims?.sub;
    if (claimsError || typeof userId !== "string") redirect("/login");

    const { data, error } = await supabase.rpc("get_my_profile");
    const profile = (Array.isArray(data) ? data[0] : data) as {
        user_id: string;
        username: string;
        display_name: string;
        role: string;
        status: string;
        must_change_password: boolean;
    } | null;
    if (error || !profile || profile.user_id !== userId || profile.role !== "teacher" || profile.status !== "active") {
        redirect("/login?status=wrong-role");
    }
    if (profile.must_change_password && !options.allowPasswordChange) redirect("/change-password");
    return { supabase, profile };
}
