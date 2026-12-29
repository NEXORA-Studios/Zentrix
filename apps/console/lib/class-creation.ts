import type { AdminClassList, TeacherCreateClassRequest } from "@zentrix/package-api_client/types";

export type CreationTeacher = { userId: string; name: string; organizations: { id: string; name: string }[] };
export type ConsoleClassList = {
    creationTeachers?: CreationTeacher[];
    classes: (AdminClassList["classes"][number] & {
        workspaceType: "legacy" | "personal" | "organization";
        workspaceName: string | null;
    })[];
};

export type CreateClassState = { error?: string; classId?: string; name?: string };

export function creationRequest(form: FormData): (TeacherCreateClassRequest & { teacherId: string }) | null {
    const name = String(form.get("name") ?? "").trim();
    const timezone = String(form.get("timezone") ?? "").trim();
    const teacherId = String(form.get("teacherId") ?? "").trim();
    const workspace = String(form.get("workspace") ?? "").trim();
    if (!teacherId || !workspace || !name || name.length > 120 || !timezone || timezone.length > 64) return null;
    const fields = { name, timezone, teacherId };
    return workspace === "personal"
        ? { ...fields, workspaceType: "personal", organizationId: null }
        : { ...fields, workspaceType: "organization", organizationId: workspace };
}

export function creationError(status: number) {
    if (status === 409) return "所选工作空间没有有效授权。请检查订阅是否已暂停或到期，或选择其他工作空间。";
    if (status === 403) return "请刷新后检查管理权限、教师状态和组织成员资格。";
    if (status === 400) return "请检查班级名称、时区、教师和工作空间。";
    if (status === 429) return "操作过于频繁，请稍后再试。";
    return "无法确认建班结果，请先刷新班级列表，避免重复创建。";
}
