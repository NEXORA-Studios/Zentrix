import { redirect } from "next/navigation";
import { siteRegisterUrl } from "@zentrix/api-client/server";

export default async function RegisterRedirect({
    searchParams,
}: {
    searchParams: Promise<{ key?: string }>;
}) {
    const { key } = await searchParams;
    redirect(siteRegisterUrl("student", typeof key === "string" ? key.trim() : undefined, "unified"));
}
