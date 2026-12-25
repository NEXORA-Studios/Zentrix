import { ApiClientError, type StudentCourseList } from "@zentrix/package-api_client";
import { StudentCourses } from "@/components/student-courses";
import { requireStudent } from "@/lib/student-session";

export default async function StudentCoursesPage() {
    const { api } = await requireStudent();
    let data: StudentCourseList["courses"] = [];
    let error: string | undefined;

    try {
        data = (await api.student.courses()).courses;
    } catch (cause) {
        error =
            cause instanceof ApiClientError && (cause.status === 0 || cause.status >= 500 || cause.code === "unavailable")
                ? "课程信息暂时无法加载，请稍后刷新重试。"
                : "课程信息暂时无法读取，请稍后刷新重试。";
    }

    return <StudentCourses courses={data} error={error} />;
}
