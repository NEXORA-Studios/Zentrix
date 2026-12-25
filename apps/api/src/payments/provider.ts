import type { BillingCycle } from "@zentrix/package-api_client/types";
import { errors } from "../http";

export interface ProviderOrderInput {
    orderId: string;
    userId: string;
    planCode: string;
    billingCycle: Extract<BillingCycle, "monthly" | "yearly">;
    amountCents: number;
    currency: string;
}

export interface ProviderOrderResult {
    provider: string;
    externalOrderId: string | null;
    status: "pending" | "paid";
    checkoutUrl: string | null;
    instructions: string | null;
}

export interface ProviderWebhookEvent {
    eventId: string | null;
    externalOrderId: string;
    status: "paid" | "cancelled";
    paidAt: string | null;
}

export interface ProviderOrderStatus {
    status: "pending" | "paid" | "cancelled";
    paidAt: string | null;
}

export interface PaymentProvider {
    readonly name: string;
    /** 创建外部订单；manual 只返回待确认说明，不触碰外部系统。 */
    createOrder(input: ProviderOrderInput): Promise<ProviderOrderResult>;
    /** 校验回调签名；manual 拒绝所有回调。 */
    verifyWebhook(rawBody: string, headers: Headers): Promise<boolean>;
    /** 解析回调为内部事件；verifyWebhook 通过后才会调用。 */
    parseWebhook(rawBody: string, headers: Headers): Promise<ProviderWebhookEvent>;
    /** 主动查询外部订单状态，用于补偿对账。 */
    queryOrder(externalOrderId: string): Promise<ProviderOrderStatus>;
}

const manualProvider: PaymentProvider = {
    name: "manual",
    async createOrder() {
        return {
            provider: "manual",
            externalOrderId: null,
            status: "pending",
            checkoutUrl: null,
            instructions: "订单已创建。请联系管理员确认付款，管理员确认后订阅自动开通。",
        };
    },
    async verifyWebhook() {
        return false;
    },
    async parseWebhook() {
        throw errors.invalid("Manual provider does not accept webhooks");
    },
    async queryOrder() {
        return { status: "pending", paidAt: null };
    },
};

const providers = new Map<string, PaymentProvider>([["manual", manualProvider]]);

export const providerNamePattern = /^[a-z0-9_-]{2,40}$/;

/** 注册新的支付 Provider（例如爱发电），业务代码不感知具体实现。 */
export function registerPaymentProvider(provider: PaymentProvider): void {
    if (!providerNamePattern.test(provider.name)) throw new Error(`Invalid payment provider name: ${provider.name}`);
    providers.set(provider.name, provider);
}

export function getPaymentProvider(name: string): PaymentProvider {
    if (!providerNamePattern.test(name)) throw errors.notFound("Unknown payment provider");
    const provider = providers.get(name);
    if (!provider) throw errors.notFound("Unknown payment provider");
    return provider;
}

export function listPaymentProviders(): string[] {
    return [...providers.keys()];
}

export { manualProvider };
