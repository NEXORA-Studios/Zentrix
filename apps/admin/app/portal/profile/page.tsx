import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { siteProfileUrl } from "@zentrix/package-api_client/server";
import { WORKSPACE_HEADER } from "@/lib/workspace";
import { requireOrgAdmin } from "@/lib/org-session";

export default async function OrganizationAdminProfileRedirect() {
    await requireOrgAdmin();
    redirect(siteProfileUrl("admin", (await headers()).get(WORKSPACE_HEADER) ?? undefined));
}
