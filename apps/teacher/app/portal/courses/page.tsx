import { ApiClientError, type TeacherCourseList } from "@zentrix/package-api_client";

import { TeacherCourses } from "@/components/teacher-courses";
import { requireTeacher } from "@/lib/teacher-session";
import { teacherAuthorization } from "@/lib/workspace";

const NOTICES: Record<string, string> = {
    invalid: "课程信息不完整：请检查课程名称与课程标识（2–100 位小写字母、数字或短横线）。",
    create: "课程创建失败，请稍后重试。",
    authorization: "未确认有效的个人教学授权，请刷新后重试。",
};

export default async function TeacherCoursesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
    const [{ error: errorParam }, { api, access }] = await Promise.all([searchParams, requireTeacher()]);
    let courses: TeacherCourseList["courses"] = [];
    let error: string | undefined;

    try {
        courses = (await api.teacher.courses()).courses;
    } catch (cause) {
        error =
            cause instanceof ApiClientError && (cause.status === 0 || cause.status >= 500 || cause.code === "unavailable")
                ? "连接教学服务时遇到问题，请稍后刷新重试。"
                : "课程数据暂时无法读取，请稍后刷新重试。";
    }

    return (
        <TeacherCourses
            courses={courses}
            readOnly={teacherAuthorization(access, "personal") !== "enabled"}
            error={error}
            notice={errorParam ? (NOTICES[errorParam] ?? NOTICES.create) : undefined}
        />
    );
}
