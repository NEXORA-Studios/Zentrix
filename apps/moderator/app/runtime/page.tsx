// function formatDate(value: string | null, locale: string) {
//     if (!value) return "—";
//     return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
// }

// function hasCurrentSecurityAttestation(node: {
//     security_attested: boolean;
//     seccomp_profile_digest: string | null;
//     rootless_runtime: boolean;
//     network_isolation_verified: boolean;
//     read_only_root_verified: boolean;
//     no_host_mounts_verified: boolean;
//     resource_limits_verified: boolean;
//     last_security_check_at: string | null;
// }) {
//     const lastCheck = node.last_security_check_at ? Date.parse(node.last_security_check_at) : Number.NaN;
//     return (
//         node.security_attested &&
//         /^sha256:[0-9a-f]{64}$/.test(node.seccomp_profile_digest ?? "") &&
//         node.rootless_runtime &&
//         node.network_isolation_verified &&
//         node.read_only_root_verified &&
//         node.no_host_mounts_verified &&
//         node.resource_limits_verified &&
//         Number.isFinite(lastCheck) &&
//         lastCheck <= Date.now() &&
//         Date.now() - lastCheck <= 24 * 60 * 60 * 1000
//     );
// }

/**
 * UI_PLAN = `
 * 页面结构：运行环境运维：环境列表展示名称/镜像/状态/资源配置；执行节点健康状态；近期提交执行状态；运行时配置表。提供新增/编辑环境、节点运维和设置修改入口。
 * 数据与交互接入：managed_environments、execution_nodes、submission_snapshots、runtime_settings 已查询；表单接 runtime-forms 与 runtime actions，操作需展示成功/失败反馈。
 * `;
 */
export default async function AdminRuntimePage() {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const [{ admin }, locale] = await Promise.all([requireAdmin(), getLocale()]);
    //     const t = await getTranslations();
    //     const nav = [
    //         { label: t("nav.overview"), href: "/", icon: LayoutDashboard },
    //         { label: t("nav.users"), href: "/users", icon: UsersRound },
    //         { label: t("nav.courses"), href: "/courses", icon: Box },
    //         { label: t("nav.runtime"), href: "/runtime", icon: Gauge },
    //         { label: t("nav.settings"), href: "/settings", icon: Settings2 },
    //     ];
    //     const [
    //         { data: environmentsData, error: environmentError },
    //         { data: nodesData },
    //         { data: queuedData },
    //         { data: settingsData },
    //     ] = await Promise.all([
    //         admin
    //             .from("managed_environments")
    //             .select(
    //                 "environment_key, display_name, category, python_version, image_digest, dependency_lock, status, created_at, retired_at"
    //             )
    //             .order("created_at", { ascending: false }),
    //         admin
    //             .from("execution_nodes")
    //             .select(
    //                 "node_key, display_name, status, endpoint, image_digest, cpu_capacity, memory_capacity_mib, disk_capacity_mib, cpu_used, memory_used_mib, active_sessions, active_tests, security_attested, seccomp_profile_digest, apparmor_profile_digest, apparmor_profile_name, rootless_runtime, network_isolation_verified, read_only_root_verified, no_host_mounts_verified, resource_limits_verified, hidden_test_isolation_verified, last_security_check_at, last_heartbeat_at, updated_at"
    //             )
    //             .order("display_name"),
    //         admin
    //             .from("submission_snapshots")
    //             .select("id, status, created_at, class_course_offerings!inner(name)")
    //             .in("status", ["queued", "running", "system_failure"])
    //             .order("created_at", { ascending: true })
    //             .limit(100),
    //         admin.from("runtime_settings").select("setting_key, setting_value, description, updated_at").order("setting_key"),
    //     ]);
    //     const environments = environmentsData ?? [];
    //     const nodes = nodesData ?? [];
    //     const queue = queuedData ?? [];
    //     const nodeHealthy = nodes.filter((node) => node.status === "healthy").length;
    //     const jobLimit = resolveExecutionJobLimit(
    //         settingsData?.find((setting) => setting.setting_key === "execution.concurrent_job_limit")?.setting_value
    //     );
    //     const queued = queue.filter((item) => item.status === "queued" || item.status === "running");
    //     const failures = queue.filter((item) => item.status === "system_failure");
    //
    //     return (
    //         <WorkspaceShell activeHref="/runtime" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
    //             <div className="flex flex-col gap-8">
    //                 <header className="flex flex-col gap-1.5">
    //                     <h1 className="text-2xl font-semibold">{t("runtime.title")}</h1>
    //                     <p className="max-w-3xl text-sm leading-6 text-muted-foreground">{t("runtime.subtitle")}</p>
    //                 </header>
    //                 {environmentError ? (
    //                     <Alert variant="destructive" role="alert">
    //                         <AlertDescription>{t("common.error")}</AlertDescription>
    //                     </Alert>
    //                 ) : null}
    //                 <dl className="grid grid-cols-1 divide-y divide-border border-y border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
    //                     <div className="py-4 sm:px-5 sm:first:pl-0">
    //                         <dt className="text-sm text-muted-foreground">{t("runtime.environments")}</dt>
    //                         <dd className="mt-1 text-2xl font-semibold tabular-nums">{environments.length}</dd>
    //                     </div>
    //                     <div className="py-4 sm:px-5">
    //                         <dt className="text-sm text-muted-foreground">{t("runtime.nodes")}</dt>
    //                         <dd className="mt-1 text-2xl font-semibold tabular-nums">
    //                             {nodeHealthy}/{nodes.length}
    //                         </dd>
    //                     </div>
    //                     <div className="py-4 sm:px-5 sm:last:pr-0">
    //                         <dt className="text-sm text-muted-foreground">
    //                             {t("runtime.jobLimit")} / {t("runtime.queue")}
    //                         </dt>
    //                         <dd className="mt-1 text-2xl font-semibold tabular-nums">
    //                             {jobLimit} · {queued.length}
    //                         </dd>
    //                         <p className="mt-1 text-xs text-muted-foreground">{t("runtime.capacityNotEnforced")}</p>
    //                     </div>
    //                 </dl>
    //
    //                 <section aria-labelledby="environments-heading">
    //                     <div className="mb-3 flex items-center gap-2">
    //                         <Box aria-hidden="true" className="size-4 text-muted-foreground" />
    //                         <h2 className="text-base font-semibold" id="environments-heading">
    //                             {t("runtime.environments")}
    //                         </h2>
    //                     </div>
    //                     {environments.length ? (
    //                         <div className="divide-y divide-border border-y border-border">
    //                             {environments.map((environment) => (
    //                                 <Collapsible className="py-3" key={environment.environment_key}>
    //                                     <CollapsibleTrigger render={<Button variant="ghost" className="min-h-10" />}>
    //                                         <span className="min-w-0">
    //                                             <strong>{environment.display_name}</strong>
    //                                             <span className="ml-2 font-mono text-xs text-muted-foreground">
    //                                                 {environment.environment_key}
    //                                             </span>
    //                                             <span className="ml-2 text-xs text-muted-foreground">
    //                                                 Python {environment.python_version} · {environment.category}
    //                                             </span>
    //                                         </span>
    //                                         <Badge variant={environment.status === "active" ? "default" : "destructive"}>
    //                                             {environment.status === "active"
    //                                                 ? t("runtime.active")
    //                                                 : environment.status === "retired"
    //                                                   ? t("runtime.retired")
    //                                                   : t("runtime.unverified")}
    //                                         </Badge>
    //                                     </CollapsibleTrigger>
    //                                     <CollapsibleContent keepMounted>
    //                                         <div className="mt-3 flex flex-col gap-2 border-l-2 border-border pl-4">
    //                                             <code className="text-xs break-all">{environment.image_digest}</code>
    //                                             <CodeBlock size="sm" className="max-h-56">
    //                                                 <CodeBlockContent className="max-h-56">
    //                                                     {environment.dependency_lock}
    //                                                 </CodeBlockContent>
    //                                             </CodeBlock>
    //                                             <time className="text-xs text-muted-foreground">
    //                                                 {formatDate(environment.created_at, locale)}
    //                                             </time>
    //                                         </div>
    //                                     </CollapsibleContent>
    //                                 </Collapsible>
    //                             ))}
    //                         </div>
    //                     ) : (
    //                         <Empty>
    //                             <EmptyHeader>
    //                                 <EmptyDescription>{t("runtime.noEnvironments")}</EmptyDescription>
    //                             </EmptyHeader>
    //                         </Empty>
    //                     )}
    //                     <Collapsible className="mt-3">
    //                         <CollapsibleTrigger render={<Button variant="ghost" className="min-h-10" />}>
    //                             {t("runtime.saveEnvironment")}
    //                         </CollapsibleTrigger>
    //                         <CollapsibleContent keepMounted>
    //                             <EnvironmentForm />
    //                         </CollapsibleContent>
    //                     </Collapsible>
    //                 </section>
    //
    //                 <section aria-labelledby="nodes-heading" className="border-t border-border pt-6">
    //                     <div className="mb-3 flex items-center gap-2">
    //                         <Activity aria-hidden="true" className="size-4 text-muted-foreground" />
    //                         <h2 className="text-base font-semibold" id="nodes-heading">
    //                             {t("runtime.nodes")}
    //                         </h2>
    //                     </div>
    //                     {nodes.length ? (
    //                         <div className="overflow-x-auto border-y border-border">
    //                             <Table className="w-full min-w-[50rem] text-left text-sm">
    //                                 <TableHeader>
    //                                     <TableRow className="text-xs text-muted-foreground">
    //                                         <TableHead className="px-3 py-2">{t("runtime.nodeName")}</TableHead>
    //                                         <TableHead className="px-3 py-2">{t("runtime.nodeStatus")}</TableHead>
    //                                         <TableHead className="px-3 py-2">{t("runtime.cpu")}</TableHead>
    //                                         <TableHead className="px-3 py-2">{t("runtime.memory")}</TableHead>
    //                                         <TableHead className="px-3 py-2">{t("runtime.disk")}</TableHead>
    //                                         <TableHead className="px-3 py-2">{t("runtime.security")}</TableHead>
    //                                         <TableHead className="px-3 py-2">{t("runtime.heartbeat")}</TableHead>
    //                                     </TableRow>
    //                                 </TableHeader>
    //                                 <TableBody>
    //                                     {nodes.map((node) => (
    //                                         <TableRow className="border-t border-border" key={node.node_key}>
    //                                             <TableCell className="px-3 py-3">
    //                                                 <p className="font-medium">{node.display_name}</p>
    //                                                 <p className="mt-1 font-mono text-xs text-muted-foreground">{node.node_key}</p>
    //                                             </TableCell>
    //                                             <TableCell className="px-3 py-3">
    //                                                 <Badge
    //                                                     variant={
    //                                                         node.status === "healthy"
    //                                                             ? "default"
    //                                                             : node.status === "offline"
    //                                                               ? "destructive"
    //                                                               : "secondary"
    //                                                     }>
    //                                                     {node.status === "healthy"
    //                                                         ? t("overview.healthy")
    //                                                         : node.status === "offline"
    //                                                           ? t("overview.offline")
    //                                                           : node.status === "degraded"
    //                                                             ? t("overview.degraded")
    //                                                             : t("overview.unavailable")}
    //                                                 </Badge>
    //                                             </TableCell>
    //                                             <TableCell className="px-3 py-3 tabular-nums">
    //                                                 {node.cpu_used}/{node.cpu_capacity}
    //                                             </TableCell>
    //                                             <TableCell className="px-3 py-3 tabular-nums">
    //                                                 {node.memory_used_mib}/{node.memory_capacity_mib} MiB
    //                                             </TableCell>
    //                                             <TableCell className="px-3 py-3 tabular-nums">
    //                                                 {node.disk_capacity_mib} MiB
    //                                             </TableCell>
    //                                             <TableCell className="px-3 py-3">
    //                                                 <Badge
    //                                                     variant={hasCurrentSecurityAttestation(node) ? "default" : "destructive"}>
    //                                                     {hasCurrentSecurityAttestation(node)
    //                                                         ? t("runtime.attested")
    //                                                         : t("runtime.unverified")}
    //                                                 </Badge>
    //                                                 <p className="mt-1 text-xs text-muted-foreground">
    //                                                     {formatDate(node.last_security_check_at, locale)}
    //                                                 </p>
    //                                             </TableCell>
    //                                             <TableCell className="px-3 py-3 text-xs text-muted-foreground">
    //                                                 {formatDate(node.last_heartbeat_at, locale)}
    //                                             </TableCell>
    //                                         </TableRow>
    //                                     ))}
    //                                 </TableBody>
    //                             </Table>
    //                         </div>
    //                     ) : (
    //                         <Empty>
    //                             <EmptyHeader>
    //                                 <EmptyDescription>{t("runtime.noNodes")}</EmptyDescription>
    //                             </EmptyHeader>
    //                         </Empty>
    //                     )}
    //                 </section>
    //
    //                 <section aria-labelledby="queue-heading" className="border-t border-border pt-6">
    //                     <div className="mb-3 flex items-center gap-2">
    //                         <Gauge aria-hidden="true" className="size-4 text-muted-foreground" />
    //                         <h2 className="text-base font-semibold" id="queue-heading">
    //                             {t("runtime.queue")}
    //                         </h2>
    //                     </div>
    //                     {queue.length ? (
    //                         <ul className="divide-y divide-border border-y border-border">
    //                             {queue.map((item) => {
    //                                 const offering = Array.isArray(item.class_course_offerings)
    //                                     ? item.class_course_offerings[0]
    //                                     : item.class_course_offerings;
    //                                 return (
    //                                     <li
    //                                         className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
    //                                         key={item.id}>
    //                                         <span className="font-mono text-xs">
    //                                             {item.id.slice(0, 8)} · {offering?.name ?? "—"}
    //                                         </span>
    //                                         <Badge variant={item.status === "system_failure" ? "destructive" : "secondary"}>
    //                                             {item.status}
    //                                         </Badge>
    //                                         <time className="text-xs text-muted-foreground">
    //                                             {formatDate(item.created_at, locale)}
    //                                         </time>
    //                                     </li>
    //                                 );
    //                             })}
    //                         </ul>
    //                     ) : (
    //                         <Empty>
    //                             <EmptyHeader>
    //                                 <EmptyDescription>{t("runtime.noQueue")}</EmptyDescription>
    //                             </EmptyHeader>
    //                         </Empty>
    //                     )}
    //                     {failures.length ? (
    //                         <p className="text-warning mt-3 text-sm">
    //                             {failures.length} · {t("runtime.platformFailuresNote")}
    //                         </p>
    //                     ) : null}
    //                 </section>
    //
    //                 <section aria-labelledby="settings-heading" className="border-t border-border pt-6">
    //                     <h2 className="mb-3 text-base font-semibold" id="settings-heading">
    //                         {t("runtime.setting")}
    //                     </h2>
    //                     {settingsData?.length ? (
    //                         <dl className="divide-y divide-border border-y border-border">
    //                             {settingsData.map((setting) => (
    //                                 <div className="grid gap-1 py-3 sm:grid-cols-[minmax(12rem,1fr)_2fr]" key={setting.setting_key}>
    //                                     <dt className="font-mono text-sm">
    //                                         {setting.setting_key}
    //                                         <p className="mt-1 font-sans text-xs text-muted-foreground">{setting.description}</p>
    //                                     </dt>
    //                                     <dd>
    //                                         <CodeBlock size="sm">
    //                                             <CodeBlockContent wrap>{JSON.stringify(setting.setting_value)}</CodeBlockContent>
    //                                         </CodeBlock>
    //                                     </dd>
    //                                 </div>
    //                             ))}
    //                         </dl>
    //                     ) : null}
    //                     <RuntimeSettingForm />
    //                 </section>
    //             </div>
    //         </WorkspaceShell>
    //     );
    // ===== 原始 UI 实现结束 =====
}
