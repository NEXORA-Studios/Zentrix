import { ApiClientError } from "@zentrix/package-api_client";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { ModeratorUsers } from "@/components/moderator-users";
import { requireAdmin } from "@/lib/admin-session";

export default async function ModeratorUsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
    const [{ q }, { api, profile }] = await Promise.all([searchParams, requireAdmin()]);
    const query = (q ?? "").trim().slice(0, 80);

    try {
        const [users, organizations] = await Promise.all([api.admin.users(query || undefined), api.admin.organizations()]);
        return (
            <ModeratorUsers
                currentUserId={profile.user_id}
                organizations={organizations.organizations.map((organization) => ({
                    id: organization.id,
                    name: organization.name,
                }))}
                query={query || undefined}
                users={users}
            />
        );
    } catch (cause) {
        const message =
            cause instanceof ApiClientError && (cause.status === 0 || cause.status >= 500 || cause.code === "unavailable")
                ? "连接管理服务时遇到问题，请稍后刷新重试。"
                : "账号数据暂时无法读取，请稍后刷新重试。";
        return (
            <div className="mx-auto w-full px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
                <ToastAlert role="alert" variant="destructive">
                    <AlertTitle>账号暂时无法读取</AlertTitle>
                    <AlertDescription>{message}</AlertDescription>
                </ToastAlert>
            </div>
        );
    }
}
