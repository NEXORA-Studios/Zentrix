"use server";

import { revalidatePath } from "next/cache";
import { ApiClientError } from "@zentrix/package-api_client";
import { requireTeacher } from "@/lib/teacher-session";

export type OrderState = {
    status?: "saved" | "error";
    instructions?: string | null;
    checkoutUrl?: string | null;
};

export async function createOrderAction(_state: OrderState, formData: FormData): Promise<OrderState> {
    const planCode = String(formData.get("planCode") ?? "");
    const billingCycle = String(formData.get("billingCycle") ?? "");
    if (!planCode || !["monthly", "yearly"].includes(billingCycle)) return { status: "error" };

    const { api } = await requireTeacher();
    try {
        const result = await api.subscriptions.createOrder({
            planCode,
            billingCycle: billingCycle as "monthly" | "yearly",
        });
        revalidatePath("/portal/settings");
        return {
            status: "saved",
            instructions: result.instructions,
            checkoutUrl: result.checkoutUrl,
        };
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error" };
        throw error;
    }
}
