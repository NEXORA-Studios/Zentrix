import { ApiClientError, type TeacherClassList, type TeacherRegistrationKeyList } from "@zentrix/package-api_client";

import { TeacherClasses } from "@/components/teacher-classes";
import { requireTeacher } from "@/lib/teacher-session";

export default async function TeacherClassesPage() {
    const { api } = await requireTeacher();
    let data: TeacherClassList = { classes: [], assignableVersions: [] };
    let keys: TeacherRegistrationKeyList = { keys: [] };
    let error: string | undefined;

    try {
        const [classList, keyList] = await Promise.all([
            api.teacher.classes(),
            api.teacher.registrationKeys().catch(() => ({ keys: [] })),
        ]);
        data = classList;
        keys = keyList;
    } catch (cause) {
        error =
            cause instanceof ApiClientError && (cause.status === 0 || cause.status >= 500 || cause.code === "unavailable")
                ? "连接教学服务时遇到问题，请稍后刷新重试。"
                : "班级与课程安排暂时无法读取，请稍后刷新重试。";
    }

    return <TeacherClasses data={data} error={error} registrationKeys={keys.keys} />;
}
