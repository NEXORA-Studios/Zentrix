import type { PendingRoleActivation, Role, RolesOverview } from "@zentrix/api-client/types";

import { authenticate } from "../auth";
import { asRows, errors, mapDbError } from "../http";
import type { PublicContext } from "../router";

export async function rolesMe(ctx: PublicContext): Promise<RolesOverview> {
    const principal = await authenticate(ctx.request, { allowPasswordChange: true });
    const admin = principal.admin();
    const userId = principal.profile.user_id;

    const [{ data: roleRows, error: roleError }, { data: pendingRows, error: pendingError }] = await Promise.all([
        admin.from("user_roles").select("role").eq("user_id", userId),
        admin.from("role_activations").select("role, class_id").eq("user_id", userId).is("activated_at", null),
    ]);
    if (roleError) throw mapDbError(roleError);
    if (pendingError) throw mapDbError(pendingError);

    const order: Role[] = ["teacher", "student", "admin"];
    const activeRoles = asRows<{ role: Role }>(roleRows)
        .map((row) => row.role)
        .sort((left, right) => order.indexOf(left) - order.indexOf(right));

    const pending = asRows<{ role: string; class_id: string | null }>(pendingRows).filter(
        (row) => row.role === "student" || row.role === "teacher"
    );
    const classIds = [...new Set(pending.map((row) => row.class_id).filter((id): id is string => Boolean(id)))];
    const classNames = new Map<string, string>();
    if (classIds.length) {
        const { data: classRows, error: classError } = await admin.from("classes").select("id, name").in("id", classIds);
        if (classError) throw mapDbError(classError);
        for (const row of asRows<{ id: string; name: string }>(classRows)) {
            classNames.set(row.id, row.name);
        }
    }

    const pendingRoles: PendingRoleActivation[] = pending.map((row) => {
        if (row.role === "student") {
            const className = row.class_id ? classNames.get(row.class_id) : null;
            return {
                role: "student",
                detail: className
                    ? `注册 Key 已绑定班级「${className}」，激活后加入班级并进入学员端。`
                    : "激活学员角色并加入对应班级。",
            };
        }
        return {
            role: "teacher",
            detail: "开放账户：激活教师角色后获得 7 天标准授权（最多 1 位老师 + 7 名学员）。",
        };
    });

    return { activeRoles, pendingRoles };
}

export async function activateRole(ctx: PublicContext) {
    const principal = await authenticate(ctx.request);
    const body = await ctx.body<{ role?: unknown }>();
    if (body.role !== "student" && body.role !== "teacher") {
        throw errors.invalid("role must be student or teacher");
    }
    const { error } = await principal.admin().rpc("server_activate_role", {
        p_user_id: principal.profile.user_id,
        p_role: body.role,
    });
    if (error) throw mapDbError(error);
    return { status: "activated" as const, role: body.role };
}
