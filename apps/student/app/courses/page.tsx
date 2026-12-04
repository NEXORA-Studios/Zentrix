// function one<T>(relation: T | T[] | null | undefined): T | null {
//     if (Array.isArray(relation)) return relation[0] ?? null;
//     return relation ?? null;
// }

/**
 * UI_PLAN = `
 * 页面结构：课程列表：每项展示课程名、班级、状态和课时完成度；支持进入课程详情，区分无课程与查询错误。
 * 数据与交互接入：class_course_offerings、lessons、learning_records 已查询；使用 offering、版本和完成记录派生进度，链接 /courses/{offering.id}。
 * `;
 */
export default async function StudentCoursesPage() {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const [{ supabase, profile }, locale] = await Promise.all([requireStudent(), getLocale()]);
    //     const t = await getTranslations();
    //     const nav = [
    //         { label: t("nav.home"), href: "/", icon: GraduationCap },
    //         { label: t("nav.courses"), href: "/courses", icon: BookOpen },
    //         { label: t("nav.classes"), href: "/classes", icon: GraduationCap },
    //         { label: t("nav.profile"), href: "/profile", icon: GraduationCap },
    //     ];
    //
    //     const { data: offerings, error } = await supabase
    //         .from("class_course_offerings")
    //         .select(
    //             "id, name, status, class_id, course_version_id, classes!inner(id, name), course_versions!inner(id, title, version_number)"
    //         )
    //         .order("started_at", { ascending: false });
    //
    //     if (error) {
    //         return (
    //             <WorkspaceShell activeHref="/courses" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
    //                 <Alert variant="destructive" role="alert">
    //                     <AlertDescription>{t("common.error")}</AlertDescription>
    //                 </Alert>
    //             </WorkspaceShell>
    //         );
    //     }
    //
    //     const items = offerings ?? [];
    //     const offeringIds = items.map((item) => item.id);
    //     const versionIds = [...new Set(items.map((item) => item.course_version_id))];
    //     const [lessonResult, progressResult] = await Promise.all([
    //         versionIds.length
    //             ? supabase.from("lessons").select("id, course_version_id, required").in("course_version_id", versionIds)
    //             : Promise.resolve({ data: [], error: null }),
    //         offeringIds.length
    //             ? supabase
    //                   .from("learning_records")
    //                   .select("offering_id, lesson_id, completed_at")
    //                   .eq("student_id", profile.user_id)
    //                   .in("offering_id", offeringIds)
    //             : Promise.resolve({ data: [], error: null }),
    //     ]);
    //     const lessons = lessonResult.data ?? [];
    //     const completed = new Set(
    //         (progressResult.data ?? [])
    //             .filter((record) => record.completed_at)
    //             .map((record) => `${record.offering_id}:${record.lesson_id}`)
    //     );
    //
    //     return (
    //         <WorkspaceShell activeHref="/courses" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
    //             <div className="flex flex-col gap-7">
    //                 <header className="flex flex-col gap-1.5">
    //                     <h1 className="text-2xl font-semibold">{t("courses.title")}</h1>
    //                     <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{t("courses.subtitle")}</p>
    //                 </header>
    //                 {items.length ? (
    //                     <ul className="divide-y divide-border border-y border-border">
    //                         {items.map((item) => {
    //                             const version = one(item.course_versions);
    //                             const classInfo = one(item.classes);
    //                             const required = lessons.filter(
    //                                 (lesson) => lesson.course_version_id === item.course_version_id && lesson.required
    //                             );
    //                             const done = required.filter((lesson) => completed.has(`${item.id}:${lesson.id}`)).length;
    //                             const progress = required.length ? Math.round((done / required.length) * 100) : 0;
    //                             return (
    //                                 <li className="py-5" key={item.id}>
    //                                     <div className="flex flex-wrap items-start justify-between gap-4">
    //                                         <div className="flex min-w-0 items-start gap-3">
    //                                             <span className="grid size-10 shrink-0 place-items-center rounded-md bg-secondary text-secondary-foreground">
    //                                                 <BookOpen aria-hidden="true" className="size-5" />
    //                                             </span>
    //                                             <div className="min-w-0">
    //                                                 <h2 className="font-semibold">{version?.title ?? item.name}</h2>
    //                                                 <p className="mt-1 text-sm text-muted-foreground">
    //                                                     {classInfo?.name ?? item.name} · v{version?.version_number}
    //                                                 </p>
    //                                                 <p className="mt-1 text-sm text-muted-foreground">
    //                                                     {done}/{required.length} {t("home.completed")}
    //                                                 </p>
    //                                             </div>
    //                                         </div>
    //                                         <a
    //                                             className={buttonVariants({ variant: "default", className: "min-h-11" })}
    //                                             href={`/courses/${item.id}`}>
    //                                             {t("courses.open")}
    //                                             <ArrowRight aria-hidden="true" className="size-4" />
    //                                         </a>
    //                                     </div>
    //                                     <Progress aria-label={`${progress}%`} value={progress} className="mt-4 ml-13" />
    //                                 </li>
    //                             );
    //                         })}
    //                     </ul>
    //                 ) : (
    //                     <Empty>
    //                         <EmptyHeader>
    //                             <EmptyDescription>{t("courses.empty")}</EmptyDescription>
    //                         </EmptyHeader>
    //                     </Empty>
    //                 )}
    //             </div>
    //         </WorkspaceShell>
    //     );
    // ===== 原始 UI 实现结束 =====
}
