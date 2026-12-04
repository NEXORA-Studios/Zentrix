// function one<T>(relation: T | T[] | null | undefined): T | null {
//     if (Array.isArray(relation)) return relation[0] ?? null;
//     return relation ?? null;
// }

// type LessonMetadata = {
//     id: string;
//     course_version_id: string;
//     slug: string;
//     title: string;
//     position: number;
//     required: boolean;
// };
// type LessonAccess = { lesson_id: string; is_open: boolean; prerequisites_remaining: number; opens_at: string | null };
// type TaskAccess = {
//     task_id: string;
//     slug: string;
//     title: string;
//     kind: "notebook" | "project";
//     required: boolean;
//     position: number;
//     is_open: boolean;
//     opens_at: string | null;
//     due_at: string | null;
// };
// type LearningProgress = { lesson_id: string; completed_at: string | null };

/**
 * UI_PLAN = `
 * 页面结构：课程详情：标题/班级/课程版本、课时目录、每课可访问或锁定状态、学习完成状态；展示任务列表、开放/截止时间和锁定状态。
 * 数据与交互接入：通过 offeringId 查询课程、lessons、get_offering_lesson_access、get_offering_task_access 与 learning_records；链接课时和任务的 slug 路由。
 * `;
 */
export default async function CourseDetailPage({ params }: { params: Promise<{ offeringId: string }> }) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const [{ offeringId }, { supabase }, locale] = await Promise.all([params, requireStudent(), getLocale()]);
    //     const t = await getTranslations();
    //     const nav = [
    //         { label: t("nav.home"), href: "/", icon: GraduationCap },
    //         { label: t("nav.courses"), href: "/courses", icon: BookOpenCheck },
    //         { label: t("nav.classes"), href: "/classes", icon: GraduationCap },
    //         { label: t("nav.profile"), href: "/profile", icon: GraduationCap },
    //     ];
    //
    //     const { data: offering, error } = await supabase
    //         .from("class_course_offerings")
    //         .select(
    //             "id, name, status, timezone, course_version_id, classes!inner(id, name), course_versions!inner(id, title, version_number, description)"
    //         )
    //         .eq("id", offeringId)
    //         .maybeSingle();
    //     if (error || !offering) notFound();
    //
    //     const { data: lessonData } = await supabase
    //         .from("lessons")
    //         .select("id, course_version_id, slug, title, position, required, available_from")
    //         .eq("course_version_id", offering.course_version_id)
    //         .order("position");
    //     const lessons = (lessonData ?? []) as LessonMetadata[];
    //     const { data: accessData } = await supabase.rpc("get_offering_lesson_access", { p_offering_id: offeringId });
    //     const access = (accessData ?? []) as LessonAccess[];
    //     const { data: taskAccessData } = await supabase.rpc("get_offering_task_access", { p_offering_id: offeringId });
    //     const tasks = (taskAccessData ?? []) as TaskAccess[];
    //     const { data: progressData } = await supabase
    //         .from("learning_records")
    //         .select("lesson_id, completed_at")
    //         .eq("offering_id", offeringId);
    //     const progress = (progressData ?? []) as LearningProgress[];
    //     const completed = new Set(progress.filter((row) => row.completed_at).map((row) => row.lesson_id));
    //     const accessByLesson = new Map(access.map((row) => [row.lesson_id, row]));
    //     const version = one(offering.course_versions);
    //     const classInfo = one(offering.classes);
    //
    //     return (
    //         <WorkspaceShell activeHref="/courses" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
    //             <div className="flex flex-col gap-7">
    //                 <a className={buttonVariants({ variant: "ghost", className: "min-h-10 w-fit" })} href="/courses">
    //                     <ArrowLeft aria-hidden="true" className="size-4" />
    //                     {t("course.back")}
    //                 </a>
    //                 <header className="flex flex-col gap-2 border-b border-border pb-6">
    //                     <p className="text-sm text-muted-foreground">{classInfo?.name ?? offering.name}</p>
    //                     <h1 className="text-2xl font-semibold">{version?.title ?? offering.name}</h1>
    //                     <p className="max-w-3xl text-sm leading-6 whitespace-pre-wrap text-muted-foreground">
    //                         {version?.description}
    //                     </p>
    //                     <p className="text-sm text-muted-foreground">
    //                         {t("course.progress")}: {lessons.length ? Math.round((completed.size / lessons.length) * 100) : 0}%
    //                     </p>
    //                 </header>
    //
    //                 <section aria-labelledby="outline-heading">
    //                     <div className="mb-3 flex items-center gap-2">
    //                         <BookOpenCheck aria-hidden="true" className="size-4 text-muted-foreground" />
    //                         <h2 className="text-base font-semibold" id="outline-heading">
    //                             {t("course.lessons")}
    //                         </h2>
    //                     </div>
    //                     {lessons.length ? (
    //                         <ol className="divide-y divide-border border-y border-border">
    //                             {lessons.map((lesson) => {
    //                                 const lessonAccess = accessByLesson.get(lesson.id);
    //                                 const isOpen = Boolean(lessonAccess?.is_open);
    //                                 const done = completed.has(lesson.id);
    //                                 return (
    //                                     <li className="flex flex-wrap items-center justify-between gap-3 py-3.5" key={lesson.id}>
    //                                         <div className="flex min-w-0 items-start gap-3">
    //                                             <Badge variant="outline">{lesson.position}</Badge>
    //                                             <div className="min-w-0">
    //                                                 <p className="font-medium">{lesson.title}</p>
    //                                                 <p className="mt-1 text-xs text-muted-foreground">
    //                                                     {lesson.required ? t("course.required") : t("course.optional")}
    //                                                 </p>
    //                                                 {done ? <Badge className="mt-1">{t("course.completed")}</Badge> : null}
    //                                             </div>
    //                                         </div>
    //                                         {isOpen ? (
    //                                             <a
    //                                                 className={buttonVariants({ variant: "ghost", className: "min-h-10" })}
    //                                                 href={`/courses/${offeringId}/lessons/${lesson.slug}`}>
    //                                                 {t("course.openLesson")}
    //                                                 <ArrowRight aria-hidden="true" className="size-4" />
    //                                             </a>
    //                                         ) : (
    //                                             <Badge variant="outline">
    //                                                 <LockKeyhole aria-hidden="true" className="size-4" />
    //                                                 {lessonAccess?.prerequisites_remaining ? t("course.locked") : t("home.locked")}
    //                                             </Badge>
    //                                         )}
    //                                     </li>
    //                                 );
    //                             })}
    //                         </ol>
    //                     ) : (
    //                         <Empty>
    //                             <EmptyHeader>
    //                                 <EmptyDescription>{t("course.empty")}</EmptyDescription>
    //                             </EmptyHeader>
    //                         </Empty>
    //                     )}
    //                 </section>
    //
    //                 <section aria-labelledby="tasks-heading">
    //                     <div className="mb-3 flex items-center gap-2">
    //                         <NotebookPen aria-hidden="true" className="size-4 text-muted-foreground" />
    //                         <h2 className="text-base font-semibold" id="tasks-heading">
    //                             {t("course.tasks")}
    //                         </h2>
    //                     </div>
    //                     {tasks?.length ? (
    //                         <ul className="divide-y divide-border border-y border-border">
    //                             {tasks.map((task) => (
    //                                 <li className="flex flex-wrap items-center justify-between gap-3 py-3.5" key={task.task_id}>
    //                                     <div>
    //                                         <p className="font-medium">{task.title}</p>
    //                                         <p className="mt-1 text-xs text-muted-foreground">
    //                                             {task.required ? t("course.required") : t("course.optional")}
    //                                         </p>
    //                                     </div>
    //                                     {task.is_open ? (
    //                                         <a
    //                                             className={buttonVariants({ variant: "ghost", className: "min-h-10" })}
    //                                             href={`/courses/${offeringId}/tasks/${task.slug}`}>
    //                                             {t("course.openTask")}
    //                                             <ArrowRight aria-hidden="true" className="size-4" />
    //                                         </a>
    //                                     ) : (
    //                                         <Badge variant="outline">
    //                                             <LockKeyhole aria-hidden="true" className="size-4" />
    //                                             {t("course.lockedTask")}
    //                                         </Badge>
    //                                     )}
    //                                 </li>
    //                             ))}
    //                         </ul>
    //                     ) : (
    //                         <Empty>
    //                             <EmptyHeader>
    //                                 <EmptyDescription>{t("course.empty")}</EmptyDescription>
    //                             </EmptyHeader>
    //                         </Empty>
    //                     )}
    //                 </section>
    //             </div>
    //         </WorkspaceShell>
    //     );
    // ===== 原始 UI 实现结束 =====
}
