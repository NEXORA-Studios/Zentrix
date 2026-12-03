import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function getStudentSession() {
    let supabase: Awaited<ReturnType<typeof createClient>>;
    try {
        supabase = await createClient();
    } catch {
        redirect("/login?status=unavailable");
    }

    const { data, error } = await supabase.auth.getClaims();
    const userId = data?.claims?.sub;
    if (error || typeof userId !== "string") redirect("/login");

    const { data: profileData, error: profileError } = await supabase.rpc("get_my_profile");
    const profile = (Array.isArray(profileData) ? profileData[0] : profileData) as {
        user_id: string;
        username: string;
        display_name: string;
        role: string;
        status: string;
        must_change_password: boolean;
    } | null;

    if (profileError || !profile || profile.user_id !== userId || profile.status !== "active" || profile.role !== "student") {
        redirect("/login");
    }

    return { supabase, profile };
}

export async function requireStudent() {
    const session = await getStudentSession();
    if (session.profile.must_change_password) redirect("/change-password");
    return session;
}

export async function requireStudentPasswordChange() {
    const session = await getStudentSession();
    if (!session.profile.must_change_password) redirect("/");
    return session;
}
