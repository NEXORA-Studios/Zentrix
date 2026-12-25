import { redirect } from "next/navigation";
import { siteLoginUrl } from "@zentrix/api-client/server";

export default async function LoginPageRedirect({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
    const { status } = await searchParams;
    redirect(siteLoginUrl("moderator", status));
}
