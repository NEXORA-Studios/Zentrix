"use server";

import { revalidatePath } from "next/cache";
import { workspacePath } from "@zentrix/package-api_client/workspace-path";
import { headers } from "next/headers";
import { ApiClientError } from "@zentrix/package-api_client";

import { createRequestApi } from "@/lib/api";
import { WORKSPACE_HEADER } from "@/lib/workspace";

export type OrgRequestState = { status?: "ok" | "error"; message?: string };

export async function createOrgRequestAction(
    organizationId: string,
    kind: "seat_purchase" | "invoice",
    _state: OrgRequestState,
    formData: FormData
): Promise<OrgRequestState> {
    if (!organizationId || (kind !== "seat_purchase" && kind !== "invoice")) {
        return { status: "error", message: "申请信息不完整。" };
    }
    const selected = (await headers()).get(WORKSPACE_HEADER);
    if (selected !== null && selected !== `org:${organizationId.toLowerCase()}`) {
        return { status: "error", message: "申请必须归属当前工作空间。" };
    }
    const note = String(formData.get("note") ?? "").trim();

    const session = createRequestApi();
    try {
        if (kind === "seat_purchase") {
            const requestedSeatLimit = Number(formData.get("requestedSeatLimit"));
            if (!Number.isSafeInteger(requestedSeatLimit) || requestedSeatLimit < 1) {
                return { status: "error", message: "请填写要增购到的席位上限。" };
            }
            await session.api.organization.createRequest({
                organizationId,
                kind,
                requestedSeatLimit,
                invoiceTitle: null,
                taxId: null,
                contactEmail: null,
                note,
            });
        } else {
            const invoiceTitle = String(formData.get("invoiceTitle") ?? "").trim();
            const taxId = String(formData.get("taxId") ?? "").trim() || null;
            const contactEmail = String(formData.get("contactEmail") ?? "")
                .trim()
                .toLowerCase();
            if (!invoiceTitle || !contactEmail) {
                return { status: "error", message: "开票申请需要填写抬头与联系邮箱。" };
            }
            await session.api.organization.createRequest({
                organizationId,
                kind,
                requestedSeatLimit: null,
                invoiceTitle,
                taxId,
                contactEmail,
                note,
            });
        }
    } catch (error) {
        if (error instanceof ApiClientError) {
            return { status: "error", message: error.message || "申请提交失败，请稍后重试。" };
        }
        throw error;
    }
    revalidatePath(selected ? workspacePath("", selected) : "/");
    return { status: "ok", message: "申请已提交，管理员处理后会更新在这里。" };
}
