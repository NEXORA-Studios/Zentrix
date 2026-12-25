import { redirect } from "next/navigation";
import { siteLoginUrl } from "@zentrix/api-client/server";

export default function RegisterRedirect() {
    redirect(siteLoginUrl("moderator"));
}
