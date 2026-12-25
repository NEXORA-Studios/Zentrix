import { redirect } from "next/navigation";
import { siteChangePasswordUrl } from "@zentrix/api-client/server";

export default function ChangePasswordRedirect() {
    redirect(siteChangePasswordUrl("moderator"));
}
