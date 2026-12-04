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
 * 页面结构：教师工作台：负责班级数/学生数等摘要，展示近期待批改提交、学生、任务、测试状态和最近反馈；提供班级与评分入口。
 * 数据与交互接入：class_teachers、class_memberships、submission_snapshots、grade_feedback、test_runs 已查询；profiles/tasks 关联用于补全名称。
 * `;
 */
export default async function TeacherHome() {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const [{ supabase, profile }, locale] = await Promise.all([requireTeacher(), getLocale()]);
    //     const t = await getTranslations();
    //     const nav = [
    //         { label: t("nav.overview"), href: "/", icon: LayoutDashboard },
    //         { label: t("nav.courses"), href: "/courses", icon: BookOpenText },
    //         { label: t("nav.classes"), href: "/classes", icon: GraduationCap },
    //         { label: t("nav.grading"), href: "/grading", icon: ClipboardCheck },
    //         { label: t("nav.settings"), href: "/settings", icon: Settings2 },
    //     ];
    //
    //     const { data: assignments, error } = await supabase
    //         .from("class_teachers")
    //         .select("class_id, classes!inner(id, name, status)")
    //         .eq("teacher_id", profile.user_id);
    //     const classes = (assignments ?? []).map((row) => one(row.classes)).filter((item) => item !== null);
    //     const classIds = classes.map((item) => item.id);
    //     const [{ data: memberships }, { data: submissions }] = await Promise.all([
    //         classIds.length
    //             ? supabase.from("class_memberships").select("id, class_id").in("class_id", classIds).is("removed_at", null)
    //             : Promise.resolve({ data: [], error: null }),
    //         classIds.length
    //             ? supabase
    //                   .from("submission_snapshots")
    //                   .select(
    //                       "id, student_id, task_id, offering_id, status, created_at, class_course_offerings!inner(class_id, name, timezone)"
    //                   )
    //                   .in("status", ["completed", "queued", "running", "system_failure"])
    //                   .order("created_at", { ascending: false })
    //                   .limit(40)
    //             : Promise.resolve({ data: [], error: null }),
    //     ]);
    //     const rows = submissions ?? [];
    //     const submissionIds = rows.map((row) => row.id);
    //     const studentIds = [...new Set(rows.map((row) => row.student_id))];
    //     const taskIds = [...new Set(rows.map((row) => row.task_id))];
    //     const [{ data: gradeRows }, { data: testRows }, { data: students }, { data: tasks }] = await Promise.all([
    //         submissionIds.length
    //             ? supabase
    //                   .from("grade_feedback")
    //                   .select("id, submission_id, decision, created_at")
    //                   .in("submission_id", submissionIds)
    //                   .order("created_at", { ascending: false })
    //             : Promise.resolve({ data: [], error: null }),
    //         submissionIds.length
    //             ? supabase
    //                   .from("test_runs")
    //                   .select("submission_id, status, score, created_at")
    //                   .in("submission_id", submissionIds)
    //                   .order("created_at", { ascending: false })
    //             : Promise.resolve({ data: [], error: null }),
    //         studentIds.length
    //             ? supabase.from("profiles").select("user_id, display_name").in("user_id", studentIds)
    //             : Promise.resolve({ data: [], error: null }),
    //         taskIds.length
    //             ? supabase.from("tasks").select("id, title").in("id", taskIds)
    //             : Promise.resolve({ data: [], error: null }),
    //     ]);
    //     const graded = new Set((gradeRows ?? []).map((row) => row.submission_id));
    //     const pending = rows.filter((row) => row.status === "completed" && !graded.has(row.id));
    //     const platformFailures = rows.filter((row) => row.status === "system_failure");
    //     const studentNames = new Map((students ?? []).map((student) => [student.user_id, student.display_name]));
    //     const taskNames = new Map((tasks ?? []).map((task) => [task.id, task.title]));
    //     const latestTest = new Map<string, { status: string; score: number | null }>();
    //     for (const test of testRows ?? [])
    //         if (!latestTest.has(test.submission_id)) latestTest.set(test.submission_id, { status: test.status, score: test.score });
    //
    //     const metrics = [
    //         {
    //             label: t("homeMetrics.assignedClasses"),
    //             value: String(classes.length),
    //             detail: t("homeMetrics.classesYouTeach"),
    //         },
    //         {
    //             label: t("homeMetrics.students"),
    //             value: String(memberships?.length ?? 0),
    //             detail: t("homeMetrics.acrossClasses"),
    //         },
    //         {
    //             label: t("homeMetrics.toReview"),
    //             value: String(pending.length),
    //             detail: t("homeMetrics.completedTests"),
    //         },
    //     ];
    //
    //     return (
    //         <WorkspaceShell activeHref="/" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
    //             <div className="flex flex-col gap-8">
    //                 <header className="flex flex-col gap-1.5">
    //                     <p className="text-sm font-medium text-muted-foreground">{t("welcome", { name: profile.display_name })}</p>
    //                     <h1 className="text-2xl font-semibold">{t("title")}</h1>
    //                     <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{t("subtitle")}</p>
    //                 </header>
    //                 {error ? (
    //                     <Alert variant="destructive" role="alert">
    //                         <AlertDescription>{t("common.error")}</AlertDescription>
    //                     </Alert>
    //                 ) : null}
    //                 <dl className="grid grid-cols-1 divide-y divide-border border-y border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
    //                     {metrics.map((metric) => (
    //                         <div className="py-4 sm:px-5 sm:first:pl-0 sm:last:pr-0" key={metric.label}>
    //                             <dt className="text-sm text-muted-foreground">{metric.label}</dt>
    //                             <dd className="mt-1 flex flex-wrap items-baseline gap-x-2">
    //                                 <span className="text-2xl font-semibold tabular-nums">{metric.value}</span>
    //                                 <span className="text-xs text-muted-foreground">{metric.detail}</span>
    //                             </dd>
    //                         </div>
    //                     ))}
    //                 </dl>
    //                 <div className="grid grid-cols-1 gap-x-12 gap-y-8 xl:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.8fr)]">
    //                     <section aria-labelledby="review-heading" className="min-w-0">
    //                         <div className="mb-3 flex items-center justify-between gap-3">
    //                             <div className="flex items-center gap-2">
    //                                 <BookOpenCheck aria-hidden="true" className="size-4 text-muted-foreground" />
    //                                 <h2 className="text-base font-semibold" id="review-heading">
    //                                     {t("review")}
    //                                 </h2>
    //                             </div>
    //                             <a className={buttonVariants({ variant: "ghost", className: "min-h-10" })} href="/grading">
    //                                 {t("viewAll")}
    //                             </a>
    //                         </div>
    //                         {pending.length ? (
    //                             <ul className="divide-y divide-border border-y border-border">
    //                                 {pending.slice(0, 8).map((submission) => {
    //                                     const offering = one(submission.class_course_offerings);
    //                                     const test = latestTest.get(submission.id);
    //                                     return (
    //                                         <li
    //                                             className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-3.5"
    //                                             key={submission.id}>
    //                                             <div className="min-w-0">
    //                                                 <p className="font-medium">
    //                                                     {taskNames.get(submission.task_id) ?? t("gradingPage.submission")}
    //                                                 </p>
    //                                                 <p className="mt-1 text-sm text-muted-foreground">
    //                                                     {studentNames.get(submission.student_id) ?? "—"} · {offering?.name ?? "—"}
    //                                                 </p>
    //                                                 <time className="mt-1 block text-xs text-muted-foreground">
    //                                                     {formatDate(submission.created_at, locale, offering?.timezone ?? "UTC")}
    //                                                 </time>
    //                                             </div>
    //                                             <Badge
    //                                                 variant={
    //                                                     test?.status === "passed"
    //                                                         ? "default"
    //                                                         : test?.status === "system_failure"
    //                                                           ? "destructive"
    //                                                           : "secondary"
    //                                                 }>
    //                                                 {test?.status === "passed"
    //                                                     ? t("statusLabels.passed")
    //                                                     : test?.status === "system_failure"
    //                                                       ? t("gradingPage.failure")
    //                                                       : t("statusLabels.review")}
    //                                             </Badge>
    //                                         </li>
    //                                     );
    //                                 })}
    //                             </ul>
    //                         ) : (
    //                             <Empty>
    //                                 <EmptyHeader>
    //                                     <EmptyDescription>{t("gradingPage.empty")}</EmptyDescription>
    //                                 </EmptyHeader>
    //                             </Empty>
    //                         )}
    //                         {platformFailures.length ? (
    //                             <div className="mt-5">
    //                                 <h3 className="mb-2 text-sm font-semibold">{t("gradingPage.platformFailures")}</h3>
    //                                 <ul className="divide-y divide-border border-y border-border">
    //                                     {platformFailures.slice(0, 5).map((submission) => (
    //                                         <li
    //                                             className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
    //                                             key={submission.id}>
    //                                             <span>
    //                                                 {taskNames.get(submission.task_id) ?? t("gradingPage.submission")} ·{" "}
    //                                                 {studentNames.get(submission.student_id) ?? "—"}
    //                                             </span>
    //                                             <span className="text-muted-foreground">{t("gradingPage.failure")}</span>
    //                                             <a
    //                                                 className={buttonVariants({ variant: "link" })}
    //                                                 href={`/grading/${submission.id}`}>
    //                                                 {t("gradingPage.open")}
    //                                             </a>
    //                                         </li>
    //                                     ))}
    //                                 </ul>
    //                             </div>
    //                         ) : null}
    //                     </section>
    //                     <section aria-labelledby="classes-heading" className="min-w-0">
    //                         <div className="mb-3 flex items-center gap-2">
    //                             <GraduationCap aria-hidden="true" className="size-4 text-muted-foreground" />
    //                             <h2 className="text-base font-semibold" id="classes-heading">
    //                                 {t("classes")}
    //                             </h2>
    //                         </div>
    //                         {classes.length ? (
    //                             <ul className="divide-y divide-border border-y border-border">
    //                                 {classes.map((classInfo) => (
    //                                     <li className="flex min-h-14 items-center justify-between gap-3 py-3" key={classInfo.id}>
    //                                         <span className="font-medium">{classInfo.name}</span>
    //                                         <a
    //                                             aria-label={`${t("classesPage.detail")}: ${classInfo.name}`}
    //                                             className={buttonVariants({ variant: "ghost", size: "icon", className: "size-10" })}
    //                                             href="/classes">
    //                                             <ArrowRight aria-hidden="true" className="size-4" />
    //                                         </a>
    //                                     </li>
    //                                 ))}
    //                             </ul>
    //                         ) : (
    //                             <Empty>
    //                                 <EmptyHeader>
    //                                     <EmptyDescription>{t("classesPage.empty")}</EmptyDescription>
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
