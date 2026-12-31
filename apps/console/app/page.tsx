import { redirect } from "next/navigation";
import { siteChangePasswordUrl, siteLoginUrl } from "@zentrix/package-api_client/server";

import { createRequestApi } from "@/lib/api";

export default async function Page() {
    const session = createRequestApi();
    let profile = null;
    try {
        profile = await session.profile();
    } catch {
        redirect(siteLoginUrl("console", "unavailable"));
    }
    if (!profile) redirect(siteLoginUrl("console"));
    if (profile.must_change_password) redirect(siteChangePasswordUrl("console"));
    redirect("/workspace/console");
}
