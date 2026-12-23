import { TeacherTaskRoute } from "@/components/teacher-task-route";

export default async function TeacherTaskPreviewPage({
    params,
}: {
    params: Promise<{ courseId: string; versionId: string; taskId: string }>;
}) {
    const { courseId, versionId, taskId } = await params;
    return <TeacherTaskRoute courseId={courseId} versionId={versionId} taskId={taskId} />;
}
