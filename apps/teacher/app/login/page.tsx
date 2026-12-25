import { redirect } from "next/navigation";
import { siteLoginUrl } from "@zentrix/package-api_client/server";

export default async function LoginPageRedirect({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
    const { status } = await searchParams;
    redirect(siteLoginUrl("teacher", status));
}
