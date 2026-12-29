import { notFound, redirect } from "next/navigation";

import { requireTeacher } from "@/lib/teacher-session";
import { portalHref, teacherAuthorization } from "@/lib/workspace";

export default async function TeacherCourseDetailPage({ params }: { params: Promise<{ courseId: string }> }) {
    const { courseId } = await params;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(courseId)) notFound();

    const { api, access, workspace } = await requireTeacher();
    const { versions } = await api.teacher.courseVersions(courseId);
    const latestVersion = versions[0];
    if (!latestVersion) notFound();

    const route = portalHref(`/portal/courses/${courseId}/${latestVersion.id}`, workspace);
    redirect(latestVersion.status === "draft" && teacherAuthorization(access, "personal") === "enabled" ? `${route}/edit` : route);
}
