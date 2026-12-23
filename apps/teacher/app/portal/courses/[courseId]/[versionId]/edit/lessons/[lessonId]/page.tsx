import { TeacherLessonRoute } from "@/components/teacher-lesson-route";

export default async function TeacherLessonEditPage({
    params,
}: {
    params: Promise<{ courseId: string; versionId: string; lessonId: string }>;
}) {
    const { courseId, versionId, lessonId } = await params;
    return <TeacherLessonRoute courseId={courseId} versionId={versionId} lessonId={lessonId} />;
}
