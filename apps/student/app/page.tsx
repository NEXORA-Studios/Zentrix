// function one<T>(relation: T | T[] | null | undefined): T | null {
//     if (Array.isArray(relation)) return relation[0] ?? null;
//     return relation ?? null;
// }

// function formatDate(value: string, locale: string, timezone: string) {
//     try {
//         return new Intl.DateTimeFormat(locale, {
//             dateStyle: "medium",
//             timeStyle: "short",
//             timeZone: timezone,
//         }).format(new Date(value));
//     } catch {
//         return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(value));
//     }
// }

/**
 * UI_PLAN = `
 * 页面结构：工作台总览：在顶部展示欢迎语；主区列出班级课程、必修课时完成进度、近期开放/截止任务和最近评分反馈。课程链接到 /courses/[offeringId]，任务链接到对应 taskSlug。
 * 数据与交互接入：数据已由 class_course_offerings、lessons、learning_records、tasks、grade_feedback 查询并组装；用 courseOfferings、visibleTasks、completedKeys、tasksById、offeringNames 映射显示。
 * `;
 */
export default async function StudentHome() {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const [{ supabase, profile }, locale] = await Promise.all([requireStudent(), getLocale()]);
    //     const t = await getTranslations();
    //     const nav = [
    //         { label: t("nav.home"), href: "/", icon: GraduationCap },
    //         { label: t("nav.courses"), href: "/courses", icon: BookOpen },
    //         { label: t("nav.classes"), href: "/classes", icon: ClipboardCheck },
    //         { label: t("nav.profile"), href: "/profile", icon: CheckCircle2 },
    //     ];
    //
    //     const { data: offerings, error: offeringsError } = await supabase
    //         .from("class_course_offerings")
    //         .select(
    //             "id, name, class_id, course_version_id, status, timezone, classes!inner(id, name), course_versions!inner(id, title, version_number)"
    //         )
    //         .order("started_at", { ascending: false });
    //
    //     if (offeringsError) {
    //         return (
    //             <WorkspaceShell activeHref="/" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
    //                 <Alert variant="destructive" role="alert">
    //                     <AlertDescription>{t("common.error")}</AlertDescription>
    //                 </Alert>
    //             </WorkspaceShell>
    //         );
    //     }
    //
    //     const courseOfferings = offerings ?? [];
    //     const offeringIds = courseOfferings.map((offering) => offering.id);
    //     const versionIds = [...new Set(courseOfferings.map((offering) => offering.course_version_id))];
    //     const [lessonResult, recordResult, taskResult, feedbackResult] = await Promise.all([
    //         versionIds.length
    //             ? supabase
    //                   .from("lessons")
    //                   .select("id, course_version_id, slug, title, position, required")
    //                   .in("course_version_id", versionIds)
    //                   .order("position")
    //             : Promise.resolve({ data: [], error: null }),
    //         offeringIds.length
    //             ? supabase
    //                   .from("learning_records")
    //                   .select("offering_id, lesson_id, completed_at")
    //                   .eq("student_id", profile.user_id)
    //                   .in("offering_id", offeringIds)
    //             : Promise.resolve({ data: [], error: null }),
    //         versionIds.length
    //             ? supabase
    //                   .from("tasks")
    //                   .select("id, course_version_id, slug, title, available_from, due_at")
    //                   .in("course_version_id", versionIds)
    //                   .order("due_at", { ascending: true })
    //             : Promise.resolve({ data: [], error: null }),
    //         supabase
    //             .from("grade_feedback")
    //             .select("id, score, decision, feedback, created_at, submission_snapshots!inner(task_id, offering_id)")
    //             .order("created_at", { ascending: false })
    //             .limit(3),
    //     ]);
    //
    //     const lessons = lessonResult.data ?? [];
    //     const records = recordResult.data ?? [];
    //     const tasks = taskResult.data ?? [];
    //     const completedKeys = new Set(
    //         records.filter((record) => record.completed_at).map((record) => `${record.offering_id}:${record.lesson_id}`)
    //     );
    //     const activeOfferingByVersion = new Map(
    //         courseOfferings
    //             .filter((offering) => offering.status === "active")
    //             .map((offering) => [offering.course_version_id, offering])
    //     );
    //     const visibleTasks = tasks
    //         .map((task) => ({ task, offering: activeOfferingByVersion.get(task.course_version_id) }))
    //         .filter((item) => item.offering && (!item.task.available_from || new Date(item.task.available_from) <= new Date()))
    //         .slice(0, 5);
    //     const taskIds = [
    //         ...new Set((feedbackResult.data ?? []).map((feedback) => one(feedback.submission_snapshots)?.task_id).filter(Boolean)),
    //     ];
    //     const [taskTitleResult, classNameResult] = await Promise.all([
    //         taskIds.length
    //             ? supabase.from("tasks").select("id, slug, title").in("id", taskIds)
    //             : Promise.resolve({ data: [], error: null }),
    //         offeringIds.length
    //             ? supabase.from("class_course_offerings").select("id, name").in("id", offeringIds)
    //             : Promise.resolve({ data: [], error: null }),
    //     ]);
    //     const tasksById = new Map((taskTitleResult.data ?? []).map((task) => [task.id, task]));
    //     const offeringNames = new Map((classNameResult.data ?? []).map((offering) => [offering.id, offering.name]));
    //
    //     return (
    //         <WorkspaceShell activeHref="/" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
    //             <div className="flex flex-col gap-8">
    //                 <header className="flex flex-col gap-1.5">
    //                     <p className="text-sm font-medium text-muted-foreground">
    //                         {t("home.welcome", { name: profile.display_name })}
    //                     </p>
    //                     <h1 className="text-2xl font-semibold">{t("home.title")}</h1>
    //                     <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{t("home.subtitle")}</p>
    //                 </header>
    //
    //                 {courseOfferings.length === 0 ? (
    //                     <section aria-labelledby="empty-courses" className="border-y border-border py-8">
    //                         <div className="flex items-start gap-3">
    //                             <GraduationCap aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
    //                             <div>
    //                                 <h2 className="font-semibold" id="empty-courses">
    //                                     {t("home.noCourses")}
    //                                 </h2>
    //                                 <Empty>
    //                                     <EmptyHeader>
    //                                         <EmptyDescription>{t("home.noCoursesBody")}</EmptyDescription>
    //                                     </EmptyHeader>
    //                                 </Empty>
    //                             </div>
    //                         </div>
    //                     </section>
    //                 ) : null}
    //
    //                 <div className="grid grid-cols-1 gap-x-12 gap-y-8 xl:grid-cols-[minmax(0,1.1fr)_minmax(18rem,0.9fr)]">
    //                     <section aria-labelledby="courses-heading" className="min-w-0">
    //                         <div className="mb-3 flex items-center gap-2">
    //                             <BookOpen aria-hidden="true" className="size-4 text-muted-foreground" />
    //                             <h2 className="text-base font-semibold" id="courses-heading">
    //                                 {t("home.myCourses")}
    //                             </h2>
    //                         </div>
    //                         {courseOfferings.length ? (
    //                             <ul className="divide-y divide-border border-y border-border">
    //                                 {courseOfferings.map((offering) => {
    //                                     const version = one(offering.course_versions);
    //                                     const classInfo = one(offering.classes);
    //                                     const requiredLessons = lessons.filter(
    //                                         (lesson) => lesson.course_version_id === offering.course_version_id && lesson.required
    //                                     );
    //                                     const completed = requiredLessons.filter((lesson) =>
    //                                         completedKeys.has(`${offering.id}:${lesson.id}`)
    //                                     ).length;
    //                                     const progress = requiredLessons.length
    //                                         ? Math.round((completed / requiredLessons.length) * 100)
    //                                         : 0;
    //                                     return (
    //                                         <li className="py-4" key={offering.id}>
    //                                             <div className="flex flex-wrap items-start justify-between gap-3">
    //                                                 <div className="min-w-0">
    //                                                     <p className="font-medium">{version?.title ?? offering.name}</p>
    //                                                     <p className="mt-1 text-sm text-muted-foreground">
    //                                                         {classInfo?.name ?? offering.name}
    //                                                     </p>
    //                                                     <p className="mt-1 text-xs text-muted-foreground">
    //                                                         {completed}/{requiredLessons.length} {t("home.completed")} · v
    //                                                         {version?.version_number}
    //                                                     </p>
    //                                                 </div>
    //                                                 <a
    //                                                     className={buttonVariants({
    //                                                         variant: "ghost",
    //                                                         className: "min-h-10 shrink-0",
    //                                                     })}
    //                                                     href={`/courses/${offering.id}`}>
    //                                                     {t("home.viewCourse")}
    //                                                     <ArrowRight aria-hidden="true" className="size-4" />
    //                                                 </a>
    //                                             </div>
    //                                             <Progress aria-label={`${progress}%`} value={progress} className="mt-3" />
    //                                         </li>
    //                                     );
    //                                 })}
    //                             </ul>
    //                         ) : (
    //                             <Empty>
    //                                 <EmptyHeader>
    //                                     <EmptyDescription>{t("courses.empty")}</EmptyDescription>
    //                                 </EmptyHeader>
    //                             </Empty>
    //                         )}
    //                     </section>
    //
    //                     <section aria-labelledby="tasks-heading" className="min-w-0">
    //                         <div className="mb-3 flex items-center gap-2">
    //                             <CalendarClock aria-hidden="true" className="size-4 text-muted-foreground" />
    //                             <h2 className="text-base font-semibold" id="tasks-heading">
    //                                 {t("home.upcoming")}
    //                             </h2>
    //                         </div>
    //                         {visibleTasks.length ? (
    //                             <ul className="divide-y divide-border border-y border-border">
    //                                 {visibleTasks.map(({ task, offering }) => (
    //                                     <li
    //                                         className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3.5"
    //                                         key={task.id}>
    //                                         <div className="min-w-0">
    //                                             <p className="font-medium">{task.title}</p>
    //                                             <p className="mt-1 text-sm text-muted-foreground">{offering?.name}</p>
    //                                         </div>
    //                                         {task.due_at ? (
    //                                             <time className="text-xs text-muted-foreground">
    //                                                 {t("home.due")}: {formatDate(task.due_at, locale, offering?.timezone ?? "UTC")}
    //                                             </time>
    //                                         ) : null}
    //                                     </li>
    //                                 ))}
    //                             </ul>
    //                         ) : (
    //                             <Empty>
    //                                 <EmptyHeader>
    //                                     <EmptyDescription>{t("home.noTasks")}</EmptyDescription>
    //                                 </EmptyHeader>
    //                             </Empty>
    //                         )}
    //                     </section>
    //                 </div>
    //
    //                 <section aria-labelledby="feedback-heading" className="border-t border-border pt-5">
    //                     <div className="mb-3 flex items-center gap-2">
    //                         <CheckCircle2 aria-hidden="true" className="size-4 text-muted-foreground" />
    //                         <h2 className="text-base font-semibold" id="feedback-heading">
    //                             {t("home.feedback")}
    //                         </h2>
    //                     </div>
    //                     {feedbackResult.data?.length ? (
    //                         <ul className="divide-y divide-border border-y border-border">
    //                             {feedbackResult.data.map((item) => {
    //                                 const submission = one(item.submission_snapshots);
    //                                 const task = tasksById.get(submission?.task_id ?? "");
    //                                 return (
    //                                     <li className="flex flex-wrap items-center justify-between gap-3 py-3.5" key={item.id}>
    //                                         <div className="min-w-0">
    //                                             <p className="font-medium">{task?.title ?? t("task.workspace")}</p>
    //                                             <p className="mt-1 text-sm text-muted-foreground">
    //                                                 {offeringNames.get(submission?.offering_id ?? "")}
    //                                             </p>
    //                                             {item.feedback ? (
    //                                                 <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.feedback}</p>
    //                                             ) : null}
    //                                         </div>
    //                                         <a
    //                                             className={buttonVariants({ variant: "ghost", className: "min-h-10" })}
    //                                             href={
    //                                                 task && submission?.offering_id
    //                                                     ? `/courses/${submission.offering_id}/tasks/${task.slug}`
    //                                                     : "/courses"
    //                                             }>
    //                                             {t("home.readFeedback")}
    //                                             <ArrowRight aria-hidden="true" className="size-4" />
    //                                         </a>
    //                                     </li>
    //                                 );
    //                             })}
    //                         </ul>
    //                     ) : (
    //                         <Empty>
    //                             <EmptyHeader>
    //                                 <EmptyDescription>{t("home.noFeedback")}</EmptyDescription>
    //                             </EmptyHeader>
    //                         </Empty>
    //                     )}
    //                 </section>
    //             </div>
    //         </WorkspaceShell>
    //     );
    // ===== 原始 UI 实现结束 =====
}
