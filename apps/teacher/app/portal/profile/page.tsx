import { redirect } from "next/navigation";
import { siteProfileUrl } from "@zentrix/package-api_client/server";
import { requireTeacher } from "@/lib/teacher-session";

export default async function TeacherProfileRedirect() {
    const { workspace } = await requireTeacher();
    redirect(siteProfileUrl("teacher", workspace));
}
