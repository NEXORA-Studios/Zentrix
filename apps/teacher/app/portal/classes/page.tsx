import { ApiClientError, type TeacherClassList, type TeacherRegistrationKey } from "@zentrix/package-api_client";
import { TeacherClasses } from "@/components/teacher-classes";
import { TeacherQueryError } from "@/components/teacher-query-error";
import { requireTeacher } from "@/lib/teacher-session";
import {
    classWorkspaceId,
    loadRegistrationKeys,
    scopeClasses,
    teacherAuthorization,
    teacherClassWorkspaceId,
} from "@/lib/workspace";

export default async function TeacherClassesPage() {
    const { api, profile, workspace, selected, access } = await requireTeacher();
    const workspaces = access?.choices ?? [];
    const authorization = teacherAuthorization(access, workspace);
    let data: TeacherClassList = { classes: [], assignableVersions: [] };
    let keys: TeacherRegistrationKey[] = [];
    let error: string | undefined;
    let keyStatus: Awaited<ReturnType<typeof loadRegistrationKeys>>["status"] = "disabled";
    const writableWorkspaces = new Set(workspaces.filter((item) => item.canCreate).map(classWorkspaceId));
    try {
        const [classList, keyList] = await Promise.all([
            api.teacher.classes(),
            loadRegistrationKeys(authorization, async () => (await api.teacher.registrationKeys()).keys),
        ]);
        keyStatus = keyList.status;
        // Filter before serializing client props, including registration codes.
        ({ data, keys } = selected
            ? scopeClasses(classList, keyList.keys, selected, profile.user_id)
            : { data: classList, keys: keyList.keys });
        const writableClasses = new Set(
            data.classes.filter((item) => writableWorkspaces.has(teacherClassWorkspaceId(item))).map((item) => item.id)
        );
        keys = keys.filter((item) => writableClasses.has(item.classId));
    } catch (cause) {
        error =
            cause instanceof ApiClientError && (cause.status === 0 || cause.status >= 500 || cause.code === "unavailable")
                ? "连接教学服务时遇到问题，请稍后刷新重试。"
                : "班级与课程安排暂时无法读取，请稍后刷新重试。";
    }
    return (
        <TeacherClasses
            key={workspace ?? "all"}
            data={data}
            error={error}
            registrationKeys={keys}
            keyStatus={keyStatus}
            keyNotice={
                keyStatus === "unavailable" && authorization === "enabled" ? (
                    <TeacherQueryError title="注册 Key 暂时无法读取">重试成功前不能生成或撤销注册 Key。</TeacherQueryError>
                ) : null
            }
            workspaces={workspaces}
            workspace={workspace}
        />
    );
}
