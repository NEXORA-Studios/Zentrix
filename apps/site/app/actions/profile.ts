"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiClientError } from "@zentrix/package-api_client";
import type { ProfileUpdateState } from "@zentrix/package-app_shell";

import type { Profile } from "@zentrix/package-api_client/types";
import { createRequestApi } from "@/lib/api";

export async function updateProfileAction(
    _previous: ProfileUpdateState,
    formData: FormData
): Promise<ProfileUpdateState> {
    const session = createRequestApi();
    let profile: Profile | null;
    try {
        profile = await session.profile();
    } catch {
        profile = null;
    }
    if (!profile) redirect("/auth/login");
    if (profile.must_change_password) redirect("/auth/change-password");

    const body = new FormData();
    body.set("displayName", String(formData.get("displayName") ?? ""));
    const email = formData.get("email");
    if (email !== null && email !== undefined) body.set("email", String(email));
    if (formData.get("removeAvatar") === "true") body.set("removeAvatar", "true");
    const avatar = formData.get("avatar");
    if (avatar instanceof File && avatar.size > 0) body.set("avatar", avatar);

    try {
        await session.api.auth.updateProfile(body);
    } catch (error) {
        if (error instanceof ApiClientError) {
            return { status: "error", message: error.message || "资料保存失败，请稍后重试。" };
        }
        return { status: "error", message: "资料保存失败，请稍后重试。" };
    }

    revalidatePath("/profile");
    return { status: "success", message: "个人资料已保存。" };
}
