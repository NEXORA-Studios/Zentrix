import { redirect } from "next/navigation";
import { siteLoginUrl } from "@zentrix/package-api_client/server";

export default function RegisterPageRedirect() {
    redirect(siteLoginUrl("admin"));
}
