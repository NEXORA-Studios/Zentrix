"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type LoginErrorCode = "invalid" | "unavailable" | "wrongRole";
export type LoginState = { errorCode?: LoginErrorCode };

export async function loginAction(_previousState: LoginState, formData: FormData): Promise<LoginState> {
    const username = String(formData.get("username") ?? "")
        .trim()
        .toLowerCase();
    const password = String(formData.get("password") ?? "");

    if (!/^[a-z0-9._-]{3,40}$/.test(username) || password.length === 0 || password.length > 256) {
        return { errorCode: "invalid" };
    }

    let supabase;
    try {
        supabase = await createClient();
    } catch {
        return { errorCode: "unavailable" };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
        email: `${username}@app.zentrix`,
        password,
    });
    if (error || !data.user) return { errorCode: "invalid" };

    const { data: profileData, error: profileError } = await supabase.rpc("get_my_profile");
    const profile = (Array.isArray(profileData) ? profileData[0] : profileData) as {
        role: string;
        status: string;
        must_change_password: boolean;
    } | null;

    if (profileError || !profile || profile.status !== "active") {
        await supabase.auth.signOut({ scope: "local" });
        return { errorCode: "invalid" };
    }
    if (profile.role !== "student") {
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
