import { redirect } from "next/navigation";
import { siteChangePasswordUrl } from "@zentrix/package-api_client/server";

export default function ChangePasswordRedirect() {
    redirect(siteChangePasswordUrl("student"));
}
