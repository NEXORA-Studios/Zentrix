import type { ActivateRoleResult, PendingRoleActivation, Role, RolesOverview } from "@zentrix/package-api_client/types";
import type { SupabaseClient } from "@supabase/supabase-js";

import { authenticate } from "../auth";
import { asRows, errors, mapDbError } from "../http";
import type { PublicContext } from "../router";

const previewFailure = "暂时无法读取入班信息，请重新预览后再激活。";

type StudentPreview = {
    detail: string;
    confirmation?: string;
    previewUnavailable?: boolean;
};

async function previewStudent(admin: SupabaseClient, userId: string): Promise<StudentPreview> {
    const { data, error } = await admin.rpc("server_preview_student_activation", { p_user_id: userId });
    if (error || !data || typeof data.class_name !== "string" || !data.class_name || !data.class_id) {
        throw errors.unavailable(previewFailure);
    }
    const target = `激活后加入班级「${data.class_name}」。`;
    if (data.workspace_type === "personal" || data.workspace_type === "legacy") return { detail: target };
    if (
        data.workspace_type !== "organization" ||
        !data.organization_id ||
        typeof data.organization_name !== "string" ||
        !data.organization_name ||
        typeof data.already_member !== "boolean" ||
        typeof data.organization_active !== "boolean" ||
        typeof data.will_pause_personal !== "boolean"
    ) {
        throw errors.unavailable(previewFailure);
    }
    const membership = data.already_member
        ? `你已是「${data.organization_name}」的成员，无需重复加入。`
        : `你将自动加入组织「${data.organization_name}」，占用 1 个组织席位。`;
    const impact = data.will_pause_personal
        ? "组织授权优先，个人授权将暂停，剩余时长保留至组织授权结束或离组后恢复。"
        : data.organization_active
          ? "本次激活不会新增个人授权暂停。"
          : "该组织目前没有生效的授权，本次激活不会暂停个人授权。";
    const detail = [target, membership, impact].join("\n");
    // Bind the disclosure to this account; SQL compares these fields under the admission locks.
    const preview = {
        class_id: data.class_id,
        class_name: data.class_name,
        workspace_type: data.workspace_type,
        organization_id: data.organization_id,
        organization_name: data.organization_name,
        already_member: data.already_member,
        organization_active: data.organization_active,
        will_pause_personal: data.will_pause_personal,
    };
    return { detail, confirmation: JSON.stringify({ userId, preview }) };
}

export async function rolesMe(ctx: PublicContext): Promise<RolesOverview> {
    const principal = await authenticate(ctx.request, { allowPasswordChange: true });
    const admin = principal.admin();
    const userId = principal.profile.user_id;

    const [{ data: roleRows, error: roleError }, { data: pendingRows, error: pendingError }] = await Promise.all([
        admin.from("user_roles").select("role").eq("user_id", userId),
        admin.from("role_activations").select("role").eq("user_id", userId).is("activated_at", null),
    ]);
    if (roleError) throw mapDbError(roleError);
    if (pendingError) throw mapDbError(pendingError);

    const order: Role[] = ["teacher", "student", "admin", "console"];
    const activeRoles = asRows<{ role: Role }>(roleRows)
        .map((row) => row.role)
        .sort((left, right) => order.indexOf(left) - order.indexOf(right));

    const pendingRoles: PendingRoleActivation[] = [];
    for (const { role } of asRows<{ role: string }>(pendingRows)) {
        if (role === "student") {
            const preview = await previewStudent(admin, userId).catch(() => ({
                detail: previewFailure,
                previewUnavailable: true,
            }));
            pendingRoles.push({ role, ...preview });
        } else if (role === "teacher") {
            pendingRoles.push({
                role,
                detail: "激活教师角色会保留已有个人授权，不重复发放试用；符合试用条件的新账号可获得 7 天标准授权（最多 1 位老师 + 7 名学员）。",
            });
        }
    }
    return { activeRoles, pendingRoles };
}

export async function activateRole(ctx: PublicContext): Promise<ActivateRoleResult> {
    const principal = await authenticate(ctx.request);
    const body = await ctx.body<{ role?: unknown; confirmation?: unknown }>();
    if (body.role !== "student" && body.role !== "teacher") {
        throw errors.invalid("role must be student or teacher");
    }
    const admin = principal.admin();
    const userId = principal.profile.user_id;
    let confirmation = null;
    if (body.role === "student" && body.confirmation !== undefined) {
        const invalid = errors.conflict("入班信息无效，请刷新页面后重新确认。");
        if (typeof body.confirmation !== "string") throw invalid;
        let parsed;
        try {
            parsed = JSON.parse(body.confirmation);
        } catch {
            throw invalid;
        }
        if (
            parsed?.userId !== userId ||
            !parsed.preview ||
            typeof parsed.preview !== "object" ||
            Array.isArray(parsed.preview)
        ) {
            throw invalid;
        }
        confirmation = parsed.preview;
    }
    const { data, error } = await admin.rpc("server_activate_role", {
        p_user_id: userId,
        p_role: body.role,
        p_confirmation: confirmation,
    });
    if (error?.code === "P0409") throw errors.conflict("入班或授权信息已变化，请刷新页面后重新确认。");
    if (body.role === "teacher" && error?.code === "55000") throw errors.conflict("此邮箱已领取过教师试用。");
    if (error) throw mapDbError(error);
    return {
        status: "activated",
        role: body.role,
        ...(body.role === "teacher" && data && Object.hasOwn(data, "trial_expires_at")
            ? { trialExpiresAt: typeof data.trial_expires_at === "string" ? data.trial_expires_at : null }
            : {}),
    };
}
