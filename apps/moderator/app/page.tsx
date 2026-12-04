/**
 * UI_PLAN = `
 * 页面结构：管理工作台：展示学生数、教师数、活动班级数、待审核课程版本数、执行节点健康/状态、进行中提交和近期审计事件。
 * 数据与交互接入：profiles、classes、course_versions、execution_nodes、submission_snapshots、audit_events 的计数/列表已查询；提供用户、课程、运行环境管理入口。
 * `;
 */
export default async function AdminOverviewPage() {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const [{ admin }, locale] = await Promise.all([requireAdmin(), getLocale()]);
    //     const t = await getTranslations();
    //     const messages = await getMessages();
    //     const nav = [
    //         { label: t("nav.overview"), href: "/", icon: LayoutDashboard },
    //         { label: t("nav.users"), href: "/users", icon: UsersRound },
    //         { label: t("nav.courses"), href: "/courses", icon: BookOpenCheck },
    //         { label: t("nav.runtime"), href: "/runtime", icon: GraduationCap },
    //         { label: t("nav.settings"), href: "/settings", icon: Settings2 },
    //     ];
    //     const [students, teachers, classes, reviews, nodes, queue, recentEvents, jobLimitSetting] = await Promise.all([
    //         admin.from("profiles").select("user_id", { count: "exact", head: true }).eq("role", "student").eq("status", "active"),
    //         admin.from("profiles").select("user_id", { count: "exact", head: true }).eq("role", "teacher").eq("status", "active"),
    //         admin.from("classes").select("id", { count: "exact", head: true }).eq("status", "active"),
    //         admin.from("course_versions").select("id", { count: "exact", head: true }).eq("status", "in_review"),
    //         admin
    //             .from("execution_nodes")
    //             .select(
    //                 "node_key, display_name, status, active_sessions, active_tests, cpu_used, cpu_capacity, memory_used_mib, memory_capacity_mib, last_heartbeat_at"
    //             )
    //             .order("display_name"),
    //         admin
    //             .from("submission_snapshots")
    //             .select("id, status, created_at")
    //             .in("status", ["queued", "running", "system_failure"])
    //             .order("created_at", { ascending: false })
    //             .limit(5),
    //         admin
    //             .from("audit_events")
    //             .select("id, actor_id, action, object_type, object_id, result, reason, created_at")
    //             .order("created_at", { ascending: false })
    //             .limit(5),
    //         admin
    //             .from("runtime_settings")
    //             .select("setting_value")
    //             .eq("setting_key", "execution.concurrent_job_limit")
    //             .maybeSingle(),
    //     ]);
    //     const metrics = [
    //         { label: t("overview.metrics.students"), value: students.count ?? 0, icon: UsersRound },
    //         { label: t("overview.metrics.teachers"), value: teachers.count ?? 0, icon: CircleUserRound },
    //         { label: t("overview.metrics.classes"), value: classes.count ?? 0, icon: CalendarDays },
    //         { label: t("overview.metrics.review"), value: reviews.count ?? 0, icon: BookOpenCheck },
    //     ];
    //     const healthyNodes = (nodes.data ?? []).filter((node) => node.status === "healthy").length;
    //     const jobLimit = resolveExecutionJobLimit(jobLimitSetting.data?.setting_value);
    //     const activeTests = (nodes.data ?? []).reduce((sum, node) => sum + (node.active_tests ?? 0), 0);
    //     const queueRows = queue.data ?? [];
    //     const serviceRows = [
    //         { name: t("overview.db"), status: "healthy", note: t("overview.adminQueryCompleted") },
    //         {
    //             name: t("overview.execution"),
    //             status:
    //                 (nodes.data ?? []).length === 0 ? "unavailable" : healthyNodes === nodes.data?.length ? "healthy" : "degraded",
    //             note: `${jobLimit} ${t("runtime.jobLimit")} · ${t("runtime.capacityNotEnforced")}`,
    //         },
    //         {
    //             name: t("overview.queue"),
    //             status: queueRows.some((row) => row.status === "running") ? "healthy" : "unavailable",
    //             note: `${queueRows.filter((row) => row.status === "queued" || row.status === "running").length} ${t("runtime.queue")}`,
    //         },
    //     ];
    //
    //     return (
    //         <WorkspaceShell activeHref="/" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
    //             <div className="flex flex-col gap-8">
    //                 <header className="flex flex-col gap-1.5">
    //                     <h1 className="text-2xl font-semibold">{t("overview.title")}</h1>
    //                     <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{t("overview.subtitle")}</p>
    //                 </header>
    //                 <dl className="grid grid-cols-1 divide-y divide-border border-y border-border sm:grid-cols-2 sm:divide-x sm:divide-y-0 xl:grid-cols-4">
    //                     {metrics.map(({ label, value, icon: Icon }) => (
    //                         <div className="flex items-center gap-3 py-4 sm:px-5 sm:first:pl-0" key={label}>
    //                             <span className="grid size-9 shrink-0 place-items-center rounded-md bg-secondary text-secondary-foreground">
    //                                 <Icon aria-hidden="true" className="size-4" />
    //                             </span>
    //                             <div>
    //                                 <dt className="text-sm text-muted-foreground">{label}</dt>
    //                                 <dd className="mt-0.5 text-2xl font-semibold tabular-nums">{value}</dd>
    //                             </div>
    //                         </div>
    //                     ))}
    //                 </dl>
    //                 <div className="grid grid-cols-1 gap-x-12 gap-y-8 xl:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.8fr)]">
    //                     <section aria-labelledby="runtime-health">
    //                         <div className="mb-3 flex items-center gap-2">
    //                             <Activity aria-hidden="true" className="size-4 text-muted-foreground" />
    //                             <h2 className="text-base font-semibold" id="runtime-health">
    //                                 {t("overview.health")}
    //                             </h2>
    //                         </div>
    //                         <ul className="divide-y divide-border border-y border-border">
    //                             {serviceRows.map((service) => (
    //                                 <li className="flex flex-wrap items-center justify-between gap-3 py-3" key={service.name}>
    //                                     <span className="font-medium">{service.name}</span>
    //                                     <Badge
    //                                         variant={
    //                                             service.status === "healthy"
    //                                                 ? "default"
    //                                                 : service.status === "degraded"
    //                                                   ? "destructive"
    //                                                   : "secondary"
    //                                         }>
    //                                         {messages.overview[service.status as keyof typeof messages.overview] as string}
    //                                     </Badge>
    //                                     <span className="w-full text-sm text-muted-foreground sm:w-auto">{service.note}</span>
    //                                 </li>
    //                             ))}
    //                         </ul>
    //                         <p className="mt-3 text-xs text-muted-foreground">
    //                             {t("overview.activeTestsRunning", { count: activeTests })}
    //                         </p>
    //                     </section>
    //                     <section aria-labelledby="recent-audit">
    //                         <div className="mb-3 flex items-center justify-between gap-3">
    //                             <h2 className="text-base font-semibold" id="recent-audit">
    //                                 {t("settings.audit")}
    //                             </h2>
    //                             <a className={buttonVariants({ variant: "ghost", className: "min-h-10" })} href="/settings">
    //                                 {t("overview.view")}
    //                             </a>
    //                         </div>
    //                         {recentEvents.data?.length ? (
    //                             <ul className="divide-y divide-border border-y border-border">
    //                                 {recentEvents.data.map((event) => (
    //                                     <li className="py-3" key={event.id}>
    //                                         <p className="font-medium">{event.action}</p>
    //                                         <p className="mt-1 text-sm text-muted-foreground">
    //                                             {event.object_type} · {event.object_id ?? "—"}
    //                                         </p>
    //                                         <time className="mt-1 block text-xs text-muted-foreground">
    //                                             {new Intl.DateTimeFormat(locale, {
    //                                                 dateStyle: "medium",
    //                                                 timeStyle: "short",
    //                                             }).format(new Date(event.created_at))}
    //                                         </time>
    //                                     </li>
    //                                 ))}
    //                             </ul>
    //                         ) : (
    //                             <Empty>
    //                                 <EmptyHeader>
    //                                     <EmptyDescription>{t("settings.noAudit")}</EmptyDescription>
    //                                 </EmptyHeader>
    //                             </Empty>
    //                         )}
    //                     </section>
    //                 </div>
    //             </div>
    //         </WorkspaceShell>
    //     );
    // ===== 原始 UI 实现结束 =====
}
