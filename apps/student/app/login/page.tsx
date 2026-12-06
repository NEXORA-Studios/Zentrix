import { redirect } from "next/navigation";

export default async function LoginRedirect({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
    const { status } = await searchParams;
    redirect(`/auth/login${status ? `?status=${encodeURIComponent(status)}` : ""}`);
}
