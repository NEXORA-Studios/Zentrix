import { TeacherCourseVersionRoute } from "@/components/teacher-course-version-route";

export default async function TeacherCourseVersionPreviewPage({
    params,
}: {
    params: Promise<{ courseId: string; versionId: string }>;
}) {
    const { courseId, versionId } = await params;
    return <TeacherCourseVersionRoute courseId={courseId} versionId={versionId} mode="preview" />;
}
