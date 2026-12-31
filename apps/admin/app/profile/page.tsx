import { redirect } from "next/navigation";
import { siteProfileUrl } from "@zentrix/package-api_client/server";

import { requireOrgAdmin } from "@/lib/org-session";

export default async function OrganizationAdminProfileRedirect() {
    await requireOrgAdmin();
    redirect(siteProfileUrl("admin"));
}
