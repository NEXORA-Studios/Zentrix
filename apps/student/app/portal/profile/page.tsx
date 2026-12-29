import { redirect } from "next/navigation";
import { siteProfileUrl } from "@zentrix/package-api_client/server";

import { requireStudent } from "@/lib/student-session";

export default async function StudentProfileRedirect() {
    const { workspace } = await requireStudent();
    redirect(siteProfileUrl("student", workspace?.id));
}
