import "server-only";

import { redirect } from "next/navigation";
import { ApiClientError } from "@zentrix/api-client";
import { createRequestApi } from "@/lib/api";

async function verifyAdministrator() {
    const session = createRequestApi();
    let profile;
    try {
        profile = await session.profile();
    } catch (error) {
        if (error instanceof ApiClientError && (error.status === 0 || error.code === "unavailable")) {
            redirect("/login?status=unavailable");
        }
        redirect("/login");
    }
    if (!profile) redirect("/login");
    if (profile.role !== "admin") {
        await session.clear();
        redirect("/login?status=wrong-role");
    }
    return { ...session, profile };
}

export async function requireAdmin() {
    const session = await verifyAdministrator();
    if (session.profile.must_change_password) redirect("/change-password");
    return session;
}

export async function requireAdminPasswordChange() {
    const session = await verifyAdministrator();
    if (!session.profile.must_change_password) redirect("/");
    return session;
}
