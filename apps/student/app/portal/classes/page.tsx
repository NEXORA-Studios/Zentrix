import { ApiClientError, type StudentClassList } from "@zentrix/package-api_client";
import { StudentClasses } from "@/components/student-classes";
import { requireStudent } from "@/lib/student-session";

export default async function StudentClassesPage() {
    const { api } = await requireStudent();
    let classes: StudentClassList["classes"] = [];
    let error: string | undefined;

    try {
        classes = (await api.student.classes()).classes;
    } catch (cause) {
        error =
            cause instanceof ApiClientError && (cause.status === 0 || cause.status >= 500 || cause.code === "unavailable")
                ? "班级信息暂时无法加载，请稍后刷新重试。"
                : "班级信息暂时无法读取，请稍后刷新重试。";
    }

    return <StudentClasses classes={classes} error={error} />;
}
