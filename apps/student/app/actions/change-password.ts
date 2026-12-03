"use server";

import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type ChangePasswordState = { errorCode?: "mismatch" | "invalid" | "failed" };

export async function changePasswordAction(
    _previousState: ChangePasswordState,
    formData: FormData
): Promise<ChangePasswordState> {
    const password = String(formData.get("password") ?? "");
    const confirmation = String(formData.get("confirmation") ?? "");
    if (password.length < 8 || password.length > 256) return { errorCode: "invalid" };
    if (password !== confirmation) return { errorCode: "mismatch" };

    let supabase;
    try {
        supabase = await createClient();
    } catch {
        return { errorCode: "failed" };
    }

    const { data: claimData, error: claimsError } = await supabase.auth.getClaims();
    const userId = claimData?.claims?.sub;
    if (claimsError || typeof userId !== "string") return { errorCode: "failed" };

    const { data: profileData, error: profileError } = await supabase.rpc("get_my_profile");
    const profile = (Array.isArray(profileData) ? profileData[0] : profileData) as {
        role: string;
        status: string;
        must_change_password: boolean;
    } | null;
    if (profileError || !profile || profile.status !== "active" || profile.role !== "student") {
        return { errorCode: "failed" };
    }
    if (!profile.must_change_password) redirect("/");

    const { error: passwordError } = await supabase.auth.updateUser({ password });
    if (passwordError) return { errorCode: "invalid" };

    try {
        const admin = createAdminClient();
        const { error: updateError } = await admin
            .from("profiles")
            .update({ must_change_password: false, updated_at: new Date().toISOString() })
            .eq("user_id", userId)
            .eq("status", "active");
        if (updateError) return { errorCode: "failed" };
    } catch {
        return { errorCode: "failed" };
    }

    redirect("/");
}
