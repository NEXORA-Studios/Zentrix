import { redirect } from "next/navigation";
import { siteRegisterUrl } from "@zentrix/package-api_client/server";

export default function RegisterPageRedirect() {
    redirect(siteRegisterUrl("teacher", undefined, "open"));
}
