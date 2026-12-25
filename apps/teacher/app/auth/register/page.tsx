import { redirect } from "next/navigation";
import { siteRegisterUrl } from "@zentrix/api-client/server";

export default function RegisterRedirect() {
    redirect(siteRegisterUrl("teacher", undefined, "open"));
}
