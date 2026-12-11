import { ApiClientError, type TeacherClassList } from "@zentrix/api-client";

import { TeacherClasses } from "@/components/teacher-classes";
import { requireTeacher } from "@/lib/teacher-session";

export default async function TeacherClassesPage() {
    const { api } = await requireTeacher();
    let data: TeacherClassList = { classes: [], assignableVersions: [] };
    let error: string | undefined;

    try {
        data = await api.teacher.classes();
    } catch (cause) {
        error =
            cause instanceof ApiClientError && (cause.status === 0 || cause.status >= 500 || cause.code === "unavailable")
                ? "连接教学服务时遇到问题，请稍后刷新重试。"
                : "班级与课程安排暂时无法读取，请稍后刷新重试。";
    }

    return <TeacherClasses data={data} error={error} />;
}
