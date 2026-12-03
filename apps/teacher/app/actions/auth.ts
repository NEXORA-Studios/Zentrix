"use server";

import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { errorCode?: "invalid" | "unavailable" | "wrongRole" };

export async function loginAction(_state: LoginState, formData: FormData): Promise<LoginState> {
    const username = String(formData.get("username") ?? "")
        .trim()
        .toLowerCase();
    const password = String(formData.get("password") ?? "");
    if (!/^[a-z0-9._-]{3,40}$/.test(username) || password.length < 1 || password.length > 256) return { errorCode: "invalid" };

    let supabase;
    try {
        supabase = await createClient();
    } catch {
        return { errorCode: "unavailable" };
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email: `${username}@app.zentrix`, password });
    if (error || !data.user) return { errorCode: "invalid" };

    const { data: profileData, error: profileError } = await supabase.rpc("get_my_profile");
    const profile = (Array.isArray(profileData) ? profileData[0] : profileData) as {
        user_id: string;
        role: string;
        status: string;
        must_change_password: boolean;
    } | null;
    if (profileError || !profile || profile.user_id !== data.user.id || profile.status !== "active") {
        await supabase.auth.signOut({ scope: "local" });
        return { errorCode: "invalid" };
    }
    if (profile.role !== "teacher") {
        await supabase.auth.signOut({ scope: "local" });
        return { errorCode: "wrongRole" };
    }
    if (profile.must_change_password) redirect("/change-password");
    redirect("/");
}

export async function signOutAction() {
    try {
        const supabase = await createClient();
        await supabase.auth.signOut({ scope: "local" });
    } finally {
        redirect("/login");
    }
}

export type ChangePasswordState = { errorCode?: "mismatch" | "invalid" | "failed" };

export async function changePasswordAction(_state: ChangePasswordState, formData: FormData): Promise<ChangePasswordState> {
    const password = String(formData.get("password") ?? "");
    const confirmation = String(formData.get("confirmation") ?? "");
    if (password.length < 8 || password.length > 256) return { errorCode: "invalid" };
    if (password !== confirmation) return { errorCode: "mismatch" };

    try {
        const supabase = await createClient();
        const { data: claims, error: claimsError } = await supabase.auth.getClaims();
        const userId = claims?.claims?.sub;
        if (claimsError || typeof userId !== "string") return { errorCode: "failed" };
        const { data: profileData, error: profileError } = await supabase.rpc("get_my_profile");
        const profile = (Array.isArray(profileData) ? profileData[0] : profileData) as {
            user_id: string;
            role: string;
            status: string;
            must_change_password: boolean;
        } | null;
        if (profileError || !profile || profile.user_id !== userId || profile.role !== "teacher" || profile.status !== "active")
            return { errorCode: "failed" };
        if (!profile.must_change_password) redirect("/");

        const { error: passwordError } = await supabase.auth.updateUser({ password });
        if (passwordError) return { errorCode: "invalid" };
        const admin = createAdminClient();
        const { error: updateError } = await admin
            .from("profiles")
            .update({ must_change_password: false, updated_at: new Date().toISOString() })
            .eq("user_id", userId)
            .eq("status", "active");
        if (updateError) return { errorCode: "failed" };
        const { error: auditError } = await admin.from("audit_events").insert({
            actor_id: userId,
            action: "password_changed",
            object_type: "profile",
            object_id: userId,
            result: "success",
        });
        if (auditError) return { errorCode: "failed" };
        redirect("/");
    } catch (error) {
        if (error && typeof error === "object" && "digest" in error) throw error;
        return { errorCode: "failed" };
    }
}
