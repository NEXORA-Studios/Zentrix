import { redirect } from "next/navigation";
import { siteLoginUrl } from "@zentrix/package-api_client/server";

import { createRequestApi } from "@/lib/api";

export default async function Page() {
    let profile = null;
    try {
        profile = await createRequestApi().profile();
    } catch {
        redirect(siteLoginUrl("student", "unavailable"));
    }
    redirect(profile ? "/portal" : siteLoginUrl("student"));
}
