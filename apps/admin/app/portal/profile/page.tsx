import { redirect } from "next/navigation";
import { siteProfileUrl } from "@zentrix/package-api_client/server";

export default function OrganizationAdminProfileRedirect() {
    redirect(siteProfileUrl("admin"));
}
