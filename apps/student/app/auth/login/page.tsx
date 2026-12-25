import { redirect } from "next/navigation";
import { siteLoginUrl } from "@zentrix/package-api_client/server";

export default async function LoginRedirect({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
    const { status } = await searchParams;
    redirect(siteLoginUrl("student", status));
}
