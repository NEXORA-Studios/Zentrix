// function one<T>(relation: T | T[] | null | undefined): T | null {
//     if (Array.isArray(relation)) return relation[0] ?? null;
//     return relation ?? null;
// }

// type LessonRuleRow = { lesson_id: string; slug: string; title: string; is_open: boolean; opens_at: string | null };
// type TaskRuleRow = {
//     task_id: string;
//     slug: string;
//     title: string;
//     kind: string;
//     is_open: boolean;
//     opens_at: string | null;
//     due_at: string | null;
// };
// type AssignableVersionRow = { id: string; title: string; version_number: number; course_title: string };

/**
 * UI_PLAN = `
 * 页面结构：班级管理列表：班级名称/时区/状态、成员数、课程开设、必修课完成情况、任务访问状态；提供创建/编辑班级、分配课程与进入班级详情的操作。
 * 数据与交互接入：class_teachers 确定教师班级；memberships、offerings、lessons、learning_records、notebook_workspaces 和 get_offering_*_access 已用于汇总。可分配课程由 teacher_list_assignable_versions 提供。表单接 class-forms 中现有 action。
 * `;
 */
export default async function TeacherClassesPage() {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const { supabase, profile } = await requireTeacher();
    //     const t = await getTranslations();
    //     const messages = await getMessages();
    //     const nav = [
    //         { label: t("nav.overview"), href: "/", icon: LayoutDashboard },
    //         { label: t("nav.courses"), href: "/courses", icon: BookOpenText },
    //         { label: t("nav.classes"), href: "/classes", icon: GraduationCap },
    //         { label: t("nav.grading"), href: "/grading", icon: ClipboardCheck },
    //         { label: t("nav.settings"), href: "/settings", icon: Settings2 },
    //     ];
    //
    //     const { data: teacherClasses, error } = await supabase
    //         .from("class_teachers")
    //         .select("class_id, classes!inner(id, name, timezone, status, ended_at)")
    //         .eq("teacher_id", profile.user_id);
    //     const classes = (teacherClasses ?? []).map((row) => one(row.classes)).filter((item) => item !== null);
    //     const classIds = classes.map((item) => item.id);
    //     const [membershipData, offeringData] = await Promise.all([
    //         classIds.length
    //             ? supabase.from("class_memberships").select("class_id, student_id").in("class_id", classIds).is("removed_at", null)
    //             : Promise.resolve({ data: [], error: null }),
    //         classIds.length
    //             ? supabase
    //                   .from("class_course_offerings")
    //                   .select(
    //                       "id, class_id, name, timezone, status, course_version_id, course_versions!inner(title, version_number)"
    //                   )
    //                   .in("class_id", classIds)
    //                   .order("created_at", { ascending: false })
    //             : Promise.resolve({ data: [], error: null }),
    //     ]);
    //     const { data: versionData } = await supabase.rpc("teacher_list_assignable_versions");
    //     const memberRows = membershipData.data ?? [];
    //     const studentIds = [...new Set(memberRows.map((row) => row.student_id))];
    //     const offeringRows = offeringData.data ?? [];
    //     const offeringIds = offeringRows.map((row) => row.id);
    //     const versionIds = [...new Set(offeringRows.map((row) => row.course_version_id))];
    //     const [studentData, lessonData, progressData, draftData] = await Promise.all([
    //         studentIds.length
    //             ? supabase.from("profiles").select("user_id, display_name").in("user_id", studentIds)
    //             : Promise.resolve({ data: [], error: null }),
    //         versionIds.length
    //             ? supabase.from("lessons").select("id, course_version_id").in("course_version_id", versionIds).eq("required", true)
    //             : Promise.resolve({ data: [], error: null }),
    //         offeringIds.length
    //             ? supabase
    //                   .from("learning_records")
    //                   .select("student_id, offering_id, lesson_id, completed_at")
    //                   .in("offering_id", offeringIds)
    //             : Promise.resolve({ data: [], error: null }),
    //         offeringIds.length
    //             ? supabase
    //                   .from("notebook_workspaces")
    //                   .select("student_id, offering_id, task_id, updated_at")
    //                   .in("offering_id", offeringIds)
    //             : Promise.resolve({ data: [], error: null }),
    //     ]);
    //     const memberCounts = new Map<string, number>();
    //     for (const row of memberRows) memberCounts.set(row.class_id, (memberCounts.get(row.class_id) ?? 0) + 1);
    //     const studentNames = new Map((studentData.data ?? []).map((student) => [student.user_id, student.display_name]));
    //     const requiredByVersion = new Map<string, string[]>();
    //     for (const lesson of lessonData.data ?? [])
    //         requiredByVersion.set(lesson.course_version_id, [
    //             ...(requiredByVersion.get(lesson.course_version_id) ?? []),
    //             lesson.id,
    //         ]);
    //     const completedRecords = new Set(
    //         (progressData.data ?? [])
    //             .filter((row) => row.completed_at)
    //             .map((row) => `${row.student_id}:${row.offering_id}:${row.lesson_id}`)
    //     );
    //     const draftsByStudent = new Map<string, number>();
    //     for (const draft of draftData.data ?? [])
    //         draftsByStudent.set(draft.student_id, (draftsByStudent.get(draft.student_id) ?? 0) + 1);
    //     const versions = ((versionData ?? []) as AssignableVersionRow[]).map((version) => ({
    //         id: version.id,
    //         title: version.title,
    //         versionNumber: version.version_number,
    //         courseTitle: version.course_title,
    //     }));
    //
    //     const offeringControls = await Promise.all(
    //         offeringRows.map(async (offering) => {
    //             const version = one(offering.course_versions);
    //             const [{ data: lessonAccess }, { data: taskAccess }] = await Promise.all([
    //                 supabase.rpc("get_offering_lesson_access", { p_offering_id: offering.id }),
    //                 supabase.rpc("get_offering_task_access", { p_offering_id: offering.id }),
    //                 supabase.from("learning_records").select("id").eq("offering_id", offering.id).limit(1),
    //             ]);
    //             return {
    //                 offering,
    //                 version,
    //                 lessons: ((lessonAccess ?? []) as LessonRuleRow[]).map((lesson) => ({
    //                     lessonId: lesson.lesson_id,
    //                     slug: lesson.slug,
    //                     title: lesson.title,
    //                     opensAt: lesson.opens_at,
    //                 })),
    //                 tasks: ((taskAccess ?? []) as TaskRuleRow[]).map((task) => ({
    //                     taskId: task.task_id,
    //                     slug: task.slug,
    //                     title: task.title,
    //                     availableFrom: task.opens_at,
    //                     dueAt: task.due_at,
    //                 })),
    //             };
    //         })
    //     );
    //
    //     return (
    //         <WorkspaceShell activeHref="/classes" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
    //             <div className="flex flex-col gap-7">
    //                 <header className="flex flex-col gap-1.5">
    //                     <h1 className="text-2xl font-semibold">{t("classesPage.title")}</h1>
    //                     <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{t("classesPage.subtitle")}</p>
    //                 </header>
    //                 {error ? (
    //                     <Alert variant="destructive" role="alert">
    //                         <AlertDescription>{t("common.error")}</AlertDescription>
    //                     </Alert>
    //                 ) : null}
    //                 {classes.length ? (
    //                     <div className="flex flex-col divide-y divide-border border-y border-border">
    //                         {classes.map((classInfo) => {
    //                             const offerings = offeringControls.filter((item) => item.offering.class_id === classInfo.id);
    //                             const classMemberships = memberRows.filter((row) => row.class_id === classInfo.id);
    //                             const classOfferingIds = offerings.map((item) => item.offering.id);
    //                             const classRequiredTotal = offerings.reduce(
    //                                 (sum, item) => sum + (requiredByVersion.get(item.offering.course_version_id)?.length ?? 0),
    //                                 0
    //                             );
    //                             const learnerProgress = classMemberships.map((membership) => {
    //                                 const requiredKeys = offerings.flatMap((item) =>
    //                                     (requiredByVersion.get(item.offering.course_version_id) ?? []).map(
    //                                         (lessonId) => `${membership.student_id}:${item.offering.id}:${lessonId}`
    //                                     )
    //                                 );
    //                                 const done = requiredKeys.filter((key) => completedRecords.has(key)).length;
    //                                 const drafts = (draftData.data ?? []).filter(
    //                                     (draft) =>
    //                                         draft.student_id === membership.student_id &&
    //                                         classOfferingIds.includes(draft.offering_id)
    //                                 ).length;
    //                                 return {
    //                                     id: membership.student_id,
    //                                     name: studentNames.get(membership.student_id) ?? membership.student_id,
    //                                     done,
    //                                     total: classRequiredTotal,
    //                                     drafts,
    //                                     percent: requiredKeys.length ? Math.round((done / requiredKeys.length) * 100) : 0,
    //                                 };
    //                             });
    //                             return (
    //                                 <section className="py-5" key={classInfo.id}>
    //                                     <header className="flex flex-wrap items-start justify-between gap-3">
    //                                         <div className="flex min-w-0 items-start gap-3">
    //                                             <span className="grid size-10 shrink-0 place-items-center rounded-md bg-secondary text-secondary-foreground">
    //                                                 <UsersRound aria-hidden="true" className="size-5" />
    //                                             </span>
    //                                             <div className="min-w-0">
    //                                                 <h2 className="font-semibold">{classInfo.name}</h2>
    //                                                 <p className="mt-1 text-sm text-muted-foreground">
    //                                                     {memberCounts.get(classInfo.id) ?? 0} {t("classesPage.students")} ·{" "}
    //                                                     {t("classesPage.timezone")}: {classInfo.timezone}
    //                                                 </p>
    //                                             </div>
    //                                         </div>
    //                                         <Badge variant="secondary">
    //                                             {messages.classesPage.classStatus[
    //                                                 classInfo.status as keyof typeof messages.classesPage.classStatus
    //                                             ] ?? t("common.unavailable")}
    //                                         </Badge>
    //                                     </header>
    //                                     <section aria-labelledby={`learners-${classInfo.id}`} className="mt-5">
    //                                         <h3 className="mb-2 text-sm font-semibold" id={`learners-${classInfo.id}`}>
    //                                             {t("classesPage.learnerProgress")}
    //                                         </h3>
    //                                         {learnerProgress.length ? (
    //                                             <ul className="divide-y divide-border border-y border-border">
    //                                                 {learnerProgress.map((learner) => (
    //                                                     <li
    //                                                         className="grid gap-2 py-3 sm:grid-cols-[minmax(8rem,1fr)_minmax(8rem,1fr)_minmax(8rem,1fr)] sm:items-center"
    //                                                         key={learner.id}>
    //                                                         <span className="font-medium">{learner.name}</span>
    //                                                         <span className="text-sm text-muted-foreground">
    //                                                             {t("classesPage.progress")}: {learner.done}/{learner.total} (
    //                                                             {learner.percent}%)
    //                                                         </span>
    //                                                         <span className="text-sm text-muted-foreground">
    //                                                             {t("classesPage.savedDrafts")}: {learner.drafts}
    //                                                         </span>
    //                                                     </li>
    //                                                 ))}
    //                                             </ul>
    //                                         ) : (
    //                                             <Empty>
    //                                                 <EmptyHeader>
    //                                                     <EmptyDescription>{t("classesPage.noStudents")}</EmptyDescription>
    //                                                 </EmptyHeader>
    //                                             </Empty>
    //                                         )}
    //                                     </section>
    //                                     <div className="mt-4 ml-13">
    //                                         {offerings.length ? (
    //                                             offerings.map(({ offering, version, lessons, tasks }) => (
    //                                                 <Collapsible className="border-t border-border py-3" key={offering.id}>
    //                                                     <CollapsibleTrigger
    //                                                         render={<Button variant="ghost" className="min-h-10" />}>
    //                                                         <span className="flex min-w-0 items-center gap-2">
    //                                                             <BookOpenText
    //                                                                 aria-hidden="true"
    //                                                                 className="size-4 text-muted-foreground"
    //                                                             />
    //                                                             <strong className="truncate">{offering.name}</strong>
    //                                                             <span className="text-muted-foreground">
    //                                                                 {version?.title} · v{version?.version_number}
    //                                                             </span>
    //                                                         </span>
    //                                                         <span className="text-xs text-muted-foreground">
    //                                                             {t("classesPage.settings")}
    //                                                         </span>
    //                                                     </CollapsibleTrigger>
    //                                                     <CollapsibleContent keepMounted>
    //                                                         <OfferingRulesForm
    //                                                             lessons={lessons}
    //                                                             offeringId={offering.id}
    //                                                             tasks={tasks}
    //                                                             timezone={offering.timezone}
    //                                                         />
    //                                                     </CollapsibleContent>
    //                                                 </Collapsible>
    //                                             ))
    //                                         ) : (
    //                                             <Empty>
    //                                                 <EmptyHeader>
    //                                                     <EmptyDescription>{t("classesPage.noOfferings")}</EmptyDescription>
    //                                                 </EmptyHeader>
    //                                             </Empty>
    //                                         )}
    //                                         <CreateOfferingForm
    //                                             classId={classInfo.id}
    //
    //                                             timezone={classInfo.timezone}
    //                                             versions={versions}
    //                                         />
    //                                     </div>
    //                                 </section>
    //                             );
    //                         })}
    //                     </div>
    //                 ) : !error ? (
    //                     <Empty>
    //                         <EmptyHeader>
    //                             <EmptyDescription>{t("classesPage.empty")}</EmptyDescription>
    //                         </EmptyHeader>
    //                     </Empty>
    //                 ) : null}
    //             </div>
    //         </WorkspaceShell>
    //     );
    // ===== 原始 UI 实现结束 =====
}
