// function one<T>(relation: T | T[] | null | undefined): T | null {
//     if (Array.isArray(relation)) return relation[0] ?? null;
//     return relation ?? null;
// }

// function formatDate(value: string, locale: string, timezone: string) {
//     try {
//         return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: timezone }).format(
//             new Date(value)
//         );
//     } catch {
//         return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(value));
//     }
// }

/**
 * UI_PLAN = `
 * 页面结构：待批改列表：按提交时间展示学生、班级、任务、提交/测试状态和已有评分；提供进入单条提交批改的入口。
 * 数据与交互接入：submission_snapshots 联查数据，profiles/tasks 补全名称，grade_feedback 标识已评分；链接 /grading/{submission.id}。
 * `;
 */
export default async function TeacherGradingPage() {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const [{ supabase }, locale] = await Promise.all([requireTeacher(), getLocale()]);
    //     const t = await getTranslations();
    //     const nav = [
    //         { label: t("nav.overview"), href: "/", icon: LayoutDashboard },
    //         { label: t("nav.courses"), href: "/courses", icon: BookOpenCheck },
    //         { label: t("nav.classes"), href: "/classes", icon: GraduationCap },
    //         { label: t("nav.grading"), href: "/grading", icon: ClipboardCheck },
    //         { label: t("nav.settings"), href: "/settings", icon: Settings2 },
    //     ];
    //     const { data: submissions, error } = await supabase
    //         .from("submission_snapshots")
    //         .select(
    //             "id, student_id, offering_id, task_id, status, created_at, class_course_offerings!inner(id, class_id, name, timezone)"
    //         )
    //         .eq("status", "completed")
    //         .order("created_at", { ascending: false })
    //         .limit(100);
    //
    //     const rows = submissions ?? [];
    //     const studentIds = [...new Set(rows.map((row) => row.student_id))];
    //     const taskIds = [...new Set(rows.map((row) => row.task_id))];
    //     const submissionIds = rows.map((row) => row.id);
    //     const [profilesResult, tasksResult, feedbackResult] = await Promise.all([
    //         studentIds.length
    //             ? supabase.from("profiles").select("user_id, display_name").in("user_id", studentIds)
    //             : Promise.resolve({ data: [], error: null }),
    //         taskIds.length
    //             ? supabase.from("tasks").select("id, title, slug").in("id", taskIds)
    //             : Promise.resolve({ data: [], error: null }),
    //         submissionIds.length
    //             ? supabase
    //                   .from("grade_feedback")
    //                   .select("submission_id, decision, created_at")
    //                   .in("submission_id", submissionIds)
    //                   .order("created_at", { ascending: false })
    //             : Promise.resolve({ data: [], error: null }),
    //     ]);
    //     const profiles = new Map((profilesResult.data ?? []).map((profile) => [profile.user_id, profile.display_name]));
    //     const tasks = new Map((tasksResult.data ?? []).map((task) => [task.id, task]));
    //     const feedback = new Map<string, string>();
    //     for (const item of feedbackResult.data ?? [])
    //         if (!feedback.has(item.submission_id)) feedback.set(item.submission_id, item.decision);
    //
    //     return (
    //         <WorkspaceShell activeHref="/grading" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
    //             <div className="flex flex-col gap-7">
    //                 <header className="flex flex-col gap-1.5">
    //                     <h1 className="text-2xl font-semibold">{t("gradingPage.title")}</h1>
    //                     <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{t("gradingPage.subtitle")}</p>
    //                 </header>
    //                 {error ? (
    //                     <Alert variant="destructive" role="alert">
    //                         <AlertDescription>{t("common.error")}</AlertDescription>
    //                     </Alert>
    //                 ) : rows.length ? (
    //                     <ul className="divide-y divide-border border-y border-border">
    //                         {rows.map((submission) => {
    //                             const offering = one(submission.class_course_offerings);
    //                             const task = tasks.get(submission.task_id);
    //                             const decision = feedback.get(submission.id);
    //                             return (
    //                                 <li className="flex flex-wrap items-center justify-between gap-4 py-4" key={submission.id}>
    //                                     <div className="min-w-0">
    //                                         <h2 className="font-medium">{task?.title ?? t("gradingPage.submission")}</h2>
    //                                         <p className="mt-1 text-sm text-muted-foreground">
    //                                             {profiles.get(submission.student_id) ?? "—"} · {offering?.name ?? "—"}
    //                                         </p>
    //                                         <time className="mt-1 block text-xs text-muted-foreground">
    //                                             {formatDate(submission.created_at, locale, offering?.timezone ?? "UTC")}
    //                                         </time>
    //                                     </div>
    //                                     <div className="flex items-center gap-3">
    //                                         {decision ? (
    //                                             <Badge variant={decision === "passed" ? "default" : "destructive"}>
    //                                                 {decision === "passed"
    //                                                     ? t("gradingPage.passed")
    //                                                     : t("gradingPage.needsRevision")}
    //                                             </Badge>
    //                                         ) : (
    //                                             <Badge variant="secondary">{t("gradingPage.needsReview")}</Badge>
    //                                         )}
    //                                         <a
    //                                             className={buttonVariants({ variant: "ghost", className: "min-h-10" })}
    //                                             href={`/grading/${submission.id}`}>
    //                                             {t("gradingPage.open")}
    //                                             <ArrowRight aria-hidden="true" className="size-4" />
    //                                         </a>
    //                                     </div>
    //                                 </li>
    //                             );
    //                         })}
    //                     </ul>
    //                 ) : (
    //                     <Empty>
    //                         <EmptyHeader>
    //                             <EmptyDescription>{t("gradingPage.empty")}</EmptyDescription>
    //                         </EmptyHeader>
    //                     </Empty>
    //                 )}
    //             </div>
    //         </WorkspaceShell>
    //     );
    // ===== 原始 UI 实现结束 =====
}
