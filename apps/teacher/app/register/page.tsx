import { redirect } from "next/navigation";
import { siteRegisterUrl } from "@zentrix/api-client/server";

export default function RegisterPageRedirect() {
    redirect(siteRegisterUrl("teacher", undefined, "open"));
}
