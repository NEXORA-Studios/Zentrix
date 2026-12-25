"use server";

import { redirect } from "next/navigation";
import { siteLoginUrl } from "@zentrix/package-api_client/server";
import { createRequestApi } from "@/lib/api";

export async function signOutAction() {
    const session = createRequestApi();
    try {
        await session.logout();
    } finally {
        redirect(siteLoginUrl("admin"));
    }
}
