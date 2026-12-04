// type Lesson = {
//     id: string;
//     slug: string;
//     title: string;
//     content_markdown: string;
//     position: number;
//     required: boolean;
//     available_from: string | null;
//     check: null | {
//         id: string;
//         title: string;
//         passing_score: number;
//         questions: {
//             id: string;
//             kind: string;
//             prompt_markdown: string;
//             options: { id: string; label: string }[];
//             points: number;
//             position: number;
//             correct_answer: unknown;
//         }[];
//     };
// };

// type Task = {
//     id: string;
//     slug: string;
//     title: string;
//     instructions_markdown: string;
//     required: boolean;
//     position: number;
//     environment_key: string | null;
//     notebook_template: unknown;
//     test_config: unknown;
//     grading_rubric: { criteria: { id: string; label: string; max_score: number }[] };
//     available_from: string | null;
//     due_at: string | null;
//     auto_test_weight: number;
//     manual_weight: number;
//     passing_score: number;
//     minimum_auto_score: number | null;
//     minimum_manual_score: number | null;
// };

// type CourseDetail = {
//     course: { id: string; slug: string; title: string; summary: string; status: string };
//     version: { id: string; version_number: number; status: string; title: string; description: string };
//     lessons: Lesson[];
//     tasks: Task[];
// };

/**
 * UI_PLAN = `
 * 页面结构：授课课程详情：课程信息、版本与状态、班级开课情况、课时/任务内容及课程编辑入口；按权限展示可执行的教学操作。
 * 数据与交互接入：teacher_get_course_detail({p_course_id: courseId}) 返回课程详情；课程不存在/无权限时 notFound。编辑表单接 course-forms 和 courses actions。
 * `;
 */
export default async function TeacherCourseDetailPage({ params }: { params: Promise<{ courseId: string }> }) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const [{ courseId }, { supabase }] = await Promise.all([params, requireTeacher()]);
    //     const t = await getTranslations();
    //     const messages = await getMessages();
    //     const nav = [
    //         { label: t("nav.overview"), href: "/", icon: LayoutDashboard },
    //         { label: t("nav.courses"), href: "/courses", icon: BookOpenCheck },
    //         { label: t("nav.classes"), href: "/classes", icon: GraduationCap },
    //         { label: t("nav.grading"), href: "/grading", icon: ClipboardCheck },
    //         { label: t("nav.settings"), href: "/settings", icon: Settings2 },
    //     ];
    //     const { data, error } = await supabase.rpc("teacher_get_course_detail", { p_course_id: courseId });
    //     if (error || !data) {
    //         return (
    //             <WorkspaceShell activeHref="/courses" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
    //                 <Alert variant="destructive" role="alert">
    //                     <AlertDescription>{t("coursesPage.detailError")}</AlertDescription>
    //                 </Alert>
    //             </WorkspaceShell>
    //         );
    //     }
    //
    //     const detail = data as CourseDetail;
    //     const editable =
    //         detail.version.status === "draft" && (detail.course.status === "draft" || detail.course.status === "published");
    //     const canStartVersion = detail.course.status === "published" && detail.version.status === "published";
    //     const status =
    //         messages.coursesPage.status[detail.course.status as keyof typeof messages.coursesPage.status] ??
    //         t("common.unavailable");
    //     const requiredLessons = detail.lessons.filter((lesson) => lesson.required);
    //     const hasAllChecks = requiredLessons.length > 0 && requiredLessons.every((lesson) => lesson.check !== null);
    //     const hasRequiredTask = detail.tasks.some((task) => task.required);
    //
    //     return (
    //         <WorkspaceShell activeHref="/courses" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
    //             <div className="flex flex-col gap-7">
    //                 <a className={buttonVariants({ variant: "ghost", className: "min-h-10 w-fit" })} href="/courses">
    //                     <ArrowLeft aria-hidden="true" className="size-4" />
    //                     {t("common.back")}
    //                 </a>
    //                 <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
    //                     <div className="flex min-w-0 flex-col gap-1.5">
    //                         <p className="text-sm text-muted-foreground">
    //                             {detail.course.slug} · v{detail.version.version_number}
    //                         </p>
    //                         <h1 className="text-2xl font-semibold">{detail.course.title}</h1>
    //                         <p className="max-w-3xl text-sm leading-6 text-muted-foreground">{detail.course.summary}</p>
    //                     </div>
    //                     <Badge
    //                         variant={
    //                             detail.course.status === "published"
    //                                 ? "default"
    //                                 : detail.course.status === "in_review"
    //                                   ? "destructive"
    //                                   : "secondary"
    //                         }>
    //                         {status}
    //                     </Badge>
    //                 </header>
    //
    //                 {!editable && !canStartVersion ? (
    //                     <Alert role="note">
    //                         <AlertDescription>{t("coursesPage.editLocked")}</AlertDescription>
    //                     </Alert>
    //                 ) : null}
    //                 {canStartVersion ? (
    //                     <section aria-labelledby="new-version-heading" className="border-t border-border pt-6">
    //                         <h2 className="text-base font-semibold" id="new-version-heading">
    //                             {t("coursesPage.version")}
    //                         </h2>
    //                         <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("coursesPage.versionForm.source")}</p>
    //                         <CreateVersionForm courseId={detail.course.id} initialTitle={`v${detail.version.version_number + 1}`} />
    //                     </section>
    //                 ) : null}
    //
    //                 {editable ? (
    //                     <>
    //                         <section aria-labelledby="course-info-heading">
    //                             <h2 className="mb-4 text-base font-semibold" id="course-info-heading">
    //                                 {t("coursesPage.details")}
    //                             </h2>
    //                             {detail.course.status === "draft" ? (
    //                                 <CourseInfoForm
    //                                     courseId={detail.course.id}
    //                                     initial={{
    //                                         title: detail.course.title,
    //                                         slug: detail.course.slug,
    //                                         summary: detail.course.summary,
    //                                         versionTitle: detail.version.title,
    //                                         description: detail.version.description,
    //                                     }}
    //                                 />
    //                             ) : (
    //                                 <CourseVersionInfoForm
    //                                     initial={{ title: detail.version.title, description: detail.version.description }}
    //                                     versionId={detail.version.id}
    //                                 />
    //                             )}
    //                         </section>
    //
    //                         <section aria-labelledby="lessons-heading" className="border-t border-border pt-6">
    //                             <div className="mb-4 flex items-center gap-2">
    //                                 <BookOpenCheck aria-hidden="true" className="size-4 text-muted-foreground" />
    //                                 <h2 className="text-base font-semibold" id="lessons-heading">
    //                                     {t("coursesPage.lessons")}
    //                                 </h2>
    //                             </div>
    //                             {detail.lessons.length ? (
    //                                 detail.lessons.map((lesson) => (
    //                                     <div className="py-3" key={lesson.id}>
    //                                         <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
    //                                             <h3 className="font-medium">{lesson.title}</h3>
    //                                             <span className="text-xs text-muted-foreground">
    //                                                 {lesson.slug} · {lesson.required ? t("common.required") : t("common.optional")}
    //                                             </span>
    //                                         </div>
    //                                         <LessonForm lesson={lesson} position={lesson.position} versionId={detail.version.id} />
    //                                         <div className="ml-4 border-l-2 border-border pl-4">
    //                                             <div className="mb-2 flex items-center gap-2 text-sm font-medium">
    //                                                 <ClipboardCheck aria-hidden="true" className="size-4 text-muted-foreground" />
    //                                                 {lesson.check?.title ?? t("coursesPage.checkForm.template")}
    //                                             </div>
    //                                             <LessonCheckForm
    //                                                 check={lesson.check ?? undefined}
    //                                                 lessonId={lesson.id}
    //                                                 versionId={detail.version.id}
    //                                             />
    //                                         </div>
    //                                     </div>
    //                                 ))
    //                             ) : (
    //                                 <Empty>
    //                                     <EmptyHeader>
    //                                         <EmptyDescription>{t("coursesPage.noLessons")}</EmptyDescription>
    //                                     </EmptyHeader>
    //                                 </Empty>
    //                             )}
    //                             <Collapsible className="border-t border-border pt-3">
    //                                 <CollapsibleTrigger render={<Button variant="ghost" className="min-h-10" />}>
    //                                     <NotebookPen aria-hidden="true" className="size-4" />
    //                                     {t("coursesPage.lessonForm.new")}
    //                                 </CollapsibleTrigger>
    //                                 <CollapsibleContent keepMounted>
    //                                     <LessonForm position={detail.lessons.length + 1} versionId={detail.version.id} />
    //                                 </CollapsibleContent>
    //                             </Collapsible>
    //                         </section>
    //
    //                         <section aria-labelledby="tasks-heading" className="border-t border-border pt-6">
    //                             <div className="mb-4 flex items-center gap-2">
    //                                 <NotebookPen aria-hidden="true" className="size-4 text-muted-foreground" />
    //                                 <h2 className="text-base font-semibold" id="tasks-heading">
    //                                     {t("coursesPage.tasks")}
    //                                 </h2>
    //                             </div>
    //                             {detail.tasks.length ? (
    //                                 detail.tasks.map((task) => (
    //                                     <div className="py-3" key={task.id}>
    //                                         <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
    //                                             <h3 className="font-medium">{task.title}</h3>
    //                                             <span className="text-xs text-muted-foreground">{task.slug}</span>
    //                                         </div>
    //                                         <TaskForm position={task.position} task={task} versionId={detail.version.id} />
    //                                     </div>
    //                                 ))
    //                             ) : (
    //                                 <Empty>
    //                                     <EmptyHeader>
    //                                         <EmptyDescription>{t("coursesPage.noTasks")}</EmptyDescription>
    //                                     </EmptyHeader>
    //                                 </Empty>
    //                             )}
    //                             <Collapsible className="border-t border-border pt-3">
    //                                 <CollapsibleTrigger render={<Button variant="ghost" className="min-h-10" />}>
    //                                     <NotebookPen aria-hidden="true" className="size-4" />
    //                                     {t("coursesPage.taskForm.new")}
    //                                 </CollapsibleTrigger>
    //                                 <CollapsibleContent keepMounted>
    //                                     <TaskForm position={detail.tasks.length + 1} versionId={detail.version.id} />
    //                                 </CollapsibleContent>
    //                             </Collapsible>
    //                         </section>
    //
    //                         <section aria-labelledby="validation-heading" className="border-t border-border pt-6">
    //                             <h2 className="mb-3 text-base font-semibold" id="validation-heading">
    //                                 {t("coursesPage.validation")}
    //                             </h2>
    //                             <ul className="flex flex-col gap-2 text-sm">
    //                                 <li className="flex items-center gap-2">
    //                                     <span
    //                                         aria-hidden="true"
    //                                         className={requiredLessons.length ? "text-primary" : "text-destructive"}>
    //                                         {requiredLessons.length ? "✓" : "×"}
    //                                     </span>
    //                                     {t("coursesPage.validationLesson")}
    //                                 </li>
    //                                 <li className="flex items-center gap-2">
    //                                     <span aria-hidden="true" className={hasAllChecks ? "text-primary" : "text-destructive"}>
    //                                         {hasAllChecks ? "✓" : "×"}
    //                                     </span>
    //                                     {t("coursesPage.validationCheck")}
    //                                 </li>
    //                                 <li className="flex items-center gap-2">
    //                                     <span aria-hidden="true" className={hasRequiredTask ? "text-primary" : "text-destructive"}>
    //                                         {hasRequiredTask ? "✓" : "×"}
    //                                     </span>
    //                                     {t("coursesPage.validationTask")}
    //                                 </li>
    //                             </ul>
    //                             <p className="mt-3 text-sm leading-6 text-muted-foreground">{t("coursesPage.submitDescription")}</p>
    //                             <div className="mt-4">
    //                                 <SubmitReviewForm courseId={detail.course.id} />
    //                             </div>
    //                         </section>
    //                     </>
    //                 ) : (
    //                     <div className="grid gap-8 xl:grid-cols-2">
    //                         <section aria-labelledby="read-lessons">
    //                             <h2 className="mb-3 text-base font-semibold" id="read-lessons">
    //                                 {t("coursesPage.lessons")}
    //                             </h2>
    //                             <ul className="divide-y divide-border border-y border-border">
    //                                 {detail.lessons.map((lesson) => (
    //                                     <li className="py-3" key={lesson.id}>
    //                                         <p className="font-medium">{lesson.title}</p>
    //                                         <p className="mt-1 text-sm text-muted-foreground">
    //                                             {lesson.check?.title ?? t("coursesPage.checkForm.template")}
    //                                         </p>
    //                                     </li>
    //                                 ))}
    //                             </ul>
    //                         </section>
    //                         <section aria-labelledby="read-tasks">
    //                             <h2 className="mb-3 text-base font-semibold" id="read-tasks">
    //                                 {t("coursesPage.tasks")}
    //                             </h2>
    //                             <ul className="divide-y divide-border border-y border-border">
    //                                 {detail.tasks.map((task) => (
    //                                     <li className="py-3" key={task.id}>
    //                                         <p className="font-medium">{task.title}</p>
    //                                         <p className="mt-1 text-sm text-muted-foreground">{task.environment_key}</p>
    //                                     </li>
    //                                 ))}
    //                             </ul>
    //                         </section>
    //                     </div>
    //                 )}
    //             </div>
    //         </WorkspaceShell>
    //     );
    // ===== 原始 UI 实现结束 =====
}
