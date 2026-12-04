/**
 * UI_PLAN = `
 * 页面结构：授课课程列表：展示课程标题、版本/状态及关联班级；提供进入课程详情的链接，并处理空数据与查询错误。
 * 数据与交互接入：由 requireTeacher() 和 courses 查询及 searchParams 过滤提供数据；路由 /courses/{courseId}。
 * `;
 */
export default async function TeacherCoursesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const [{ supabase }, params] = await Promise.all([requireTeacher(), searchParams]);
    //     const t = await getTranslations();
    //     const messages = await getMessages();
    //     const nav = [
    //         { label: t("nav.overview"), href: "/", icon: LayoutDashboard },
    //         { label: t("nav.courses"), href: "/courses", icon: BookOpenText },
    //         { label: t("nav.classes"), href: "/classes", icon: GraduationCap },
    //         { label: t("nav.grading"), href: "/grading", icon: ClipboardCheck },
    //         { label: t("nav.settings"), href: "/settings", icon: Settings2 },
    //     ];
    //     const { data: courses, error } = await supabase
    //         .from("courses")
    //         .select("id, slug, title, summary, status, updated_at")
    //         .order("updated_at", { ascending: false });
    //
    //     return (
    //         <WorkspaceShell activeHref="/courses" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
    //             <div className="flex flex-col gap-7">
    //                 <header className="flex flex-wrap items-end justify-between gap-4">
    //                     <div className="flex flex-col gap-1.5">
    //                         <h1 className="text-2xl font-semibold">{t("coursesPage.title")}</h1>
    //                         <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{t("coursesPage.subtitle")}</p>
    //                     </div>
    //                     <a className={buttonVariants({ variant: "default", className: "min-h-11" })} href="#create-course">
    //                         <CirclePlus aria-hidden="true" className="size-4" />
    //                         {t("coursesPage.create")}
    //                     </a>
    //                 </header>
    //
    //                 {error ? (
    //                     <Alert variant="destructive" role="alert">
    //                         <AlertDescription>{t("common.error")}</AlertDescription>
    //                     </Alert>
    //                 ) : null}
    //                 {params.error ? (
    //                     <Alert variant="destructive" role="alert">
    //                         <AlertDescription>{t("common.saveFailed")}</AlertDescription>
    //                     </Alert>
    //                 ) : null}
    //                 {courses?.length ? (
    //                     <ul className="divide-y divide-border border-y border-border">
    //                         {courses.map((course) => (
    //                             <li className="flex flex-wrap items-center justify-between gap-4 py-4" key={course.id}>
    //                                 <div className="min-w-0">
    //                                     <h2 className="font-semibold">{course.title}</h2>
    //                                     <p className="mt-1 text-sm text-muted-foreground">
    //                                         {course.slug}
    //                                         {course.summary ? ` · ${course.summary}` : ""}
    //                                     </p>
    //                                 </div>
    //                                 <div className="flex items-center gap-3">
    //                                     <Badge
    //                                         variant={
    //                                             course.status === "published"
    //                                                 ? "default"
    //                                                 : course.status === "in_review"
    //                                                   ? "destructive"
    //                                                   : "secondary"
    //                                         }>
    //                                         {messages.coursesPage.status[
    //                                             course.status as keyof typeof messages.coursesPage.status
    //                                         ] ?? t("common.unavailable")}
    //                                     </Badge>
    //                                     <a
    //                                         className={buttonVariants({ variant: "ghost", className: "min-h-10" })}
    //                                         href={`/courses/${course.id}`}>
    //                                         {t("coursesPage.edit")}
    //                                     </a>
    //                                 </div>
    //                             </li>
    //                         ))}
    //                     </ul>
    //                 ) : !error ? (
    //                     <Empty>
    //                         <EmptyHeader>
    //                             <EmptyDescription>{t("coursesPage.empty")}</EmptyDescription>
    //                         </EmptyHeader>
    //                     </Empty>
    //                 ) : null}
    //
    //                 <section aria-labelledby="create-course-title" className="border-t border-border pt-6" id="create-course">
    //                     <h2 className="mb-4 text-base font-semibold" id="create-course-title">
    //                         {t("coursesPage.create")}
    //                     </h2>
    //                     <form action={createCourseAction}>
    //                         <FieldGroup className="grid max-w-3xl gap-4 sm:grid-cols-2">
    //                             <Field>
    //                                 <FieldLabel htmlFor="new-course-title">{t("coursesPage.newTitle")}</FieldLabel>
    //                                 <Input className="min-h-11" id="new-course-title" maxLength={180} name="title" required />
    //                             </Field>
    //                             <Field>
    //                                 <FieldLabel htmlFor="new-course-slug">{t("coursesPage.newSlug")}</FieldLabel>
    //                                 <Input
    //                                     className="min-h-11 font-mono"
    //                                     id="new-course-slug"
    //                                     maxLength={100}
    //                                     name="slug"
    //                                     pattern="[a-z0-9\-]{2,100}"
    //                                     required
    //                                 />
    //                             </Field>
    //                             <Field className="sm:col-span-2">
    //                                 <FieldLabel htmlFor="new-course-summary">{t("coursesPage.newSummary")}</FieldLabel>
    //                                 <Textarea className="min-h-20" id="new-course-summary" maxLength={4000} name="summary" />
    //                             </Field>
    //                             <div className="sm:col-span-2">
    //                                 <Button className="min-h-11" type="submit">
    //                                     <CirclePlus aria-hidden="true" data-icon="inline-start" />
    //                                     {t("coursesPage.create")}
    //                                 </Button>
    //                             </div>
    //                         </FieldGroup>
    //                     </form>
    //                 </section>
    //             </div>
    //         </WorkspaceShell>
    //     );
    // ===== 原始 UI 实现结束 =====
}
