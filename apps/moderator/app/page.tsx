import { redirect } from "next/navigation";
import { siteLoginUrl } from "@zentrix/api-client/server";

import { createRequestApi } from "@/lib/api";

export default async function Page() {
    let profile = null;
    try {
        profile = await createRequestApi().profile();
    } catch {
        redirect(siteLoginUrl("moderator", "unavailable"));
    }
    redirect(profile ? "/portal" : siteLoginUrl("moderator"));
}
