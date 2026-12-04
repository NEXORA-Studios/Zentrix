// function one<T>(value: T | T[] | null | undefined): T | null {
//     return Array.isArray(value) ? (value[0] ?? null) : (value ?? null);
// }
// type Course = { id: string; slug: string; title: string; status: string; summary: string };
// type Version = {
//     id: string;
//     course_id: string;
//     version_number: number;
//     status: string;
//     title: string;
//     created_by: string;
//     created_at: string;
//     published_at: string | null;
// };
// type Profile = { user_id: string; display_name: string; username: string };
// type Offering = {
//     id: string;
//     class_id: string;
//     course_version_id: string;
//     name: string;
//     status: string;
//     classes: { name: string; timezone: string } | { name: string; timezone: string }[];
// };

/**
 * UI_PLAN = `
 * 页面结构：课程版本管理列表：展示课程标题、版本、状态、编辑者/所有者、开课数量及审核状态；提供查看版本详情与审核入口。
 * 数据与交互接入：course_versions、courses、class_course_offerings 已查询，profiles 补齐相关人员；链接 /courses/{versionId}。
 * `;
 */
export default async function AdminCoursesPage() {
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
    //     const [{ data: versionsData, error: versionError }, { data: coursesData, error: courseError }, { data: offeringsData }] =
    //         await Promise.all([
    //             admin
    //                 .from("course_versions")
    //                 .select("id, course_id, version_number, status, title, created_by, created_at, published_at")
    //                 .order("created_at", { ascending: false })
    //                 .limit(200),
    //             admin
    //                 .from("courses")
    //                 .select("id, slug, title, status, summary")
    //                 .order("updated_at", { ascending: false })
    //                 .limit(200),
    //             admin
    //                 .from("class_course_offerings")
    //                 .select("id, class_id, course_version_id, name, status, classes!inner(name, timezone)")
    //                 .order("created_at", { ascending: false })
    //                 .limit(300),
    //         ]);
    //     const versions = (versionsData ?? []) as Version[];
    //     const courses = (coursesData ?? []) as Course[];
    //     const offerings = (offeringsData ?? []) as Offering[];
    //     const courseById = new Map(courses.map((course) => [course.id, course]));
    //     const userIds = [...new Set(versions.map((version) => version.created_by))];
    //     const { data: profileData } = userIds.length
    //         ? await admin.from("profiles").select("user_id, display_name, username").in("user_id", userIds)
    //         : { data: [] };
    //     const profiles = new Map(((profileData ?? []) as Profile[]).map((profile) => [profile.user_id, profile]));
    //     const pending = versions.filter((version) => version.status === "in_review");
    //
    //     return (
    //         <WorkspaceShell activeHref="/courses" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
    //             <div className="flex flex-col gap-8">
    //                 <header className="flex flex-col gap-1.5">
    //                     <h1 className="text-2xl font-semibold">{t("courses.title")}</h1>
    //                     <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{t("courses.subtitle")}</p>
    //                 </header>
    //                 {versionError || courseError ? (
    //                     <Alert variant="destructive" role="alert">
    //                         <AlertDescription>{t("common.error")}</AlertDescription>
    //                     </Alert>
    //                 ) : null}
    //                 <section aria-labelledby="review-queue">
    //                     <div className="mb-3 flex items-center justify-between">
    //                         <h2 className="text-base font-semibold" id="review-queue">
    //                             {t("courses.reviewQueue")}
    //                         </h2>
    //                         <span className="text-sm text-muted-foreground tabular-nums">{pending.length}</span>
    //                     </div>
    //                     {pending.length ? (
    //                         <ul className="divide-y divide-border border-y border-border">
    //                             {pending.map((version) => {
    //                                 const course = courseById.get(version.course_id);
    //                                 const editor = profiles.get(version.created_by);
    //                                 return (
    //                                     <li className="flex flex-wrap items-center justify-between gap-4 py-4" key={version.id}>
    //                                         <div className="min-w-0">
    //                                             <h3 className="font-semibold">{course?.title ?? version.title}</h3>
    //                                             <p className="mt-1 text-sm text-muted-foreground">
    //                                                 {version.title} · v{version.version_number} · {t("courses.owner")}:{" "}
    //                                                 {editor?.display_name ?? editor?.username ?? "—"}
    //                                             </p>
    //                                             <time className="mt-1 block text-xs text-muted-foreground">
    //                                                 {new Intl.DateTimeFormat(locale, {
    //                                                     dateStyle: "medium",
    //                                                     timeStyle: "short",
    //                                                 }).format(new Date(version.created_at))}
    //                                             </time>
    //                                         </div>
    //                                         <a
    //                                             className={buttonVariants({ variant: "ghost", className: "min-h-10" })}
    //                                             href={`/courses/${version.id}`}>
    //                                             {t("courses.inspect")}
    //                                             <ChevronRight aria-hidden="true" className="size-4" />
    //                                         </a>
    //                                     </li>
    //                                 );
    //                             })}
    //                         </ul>
    //                     ) : (
    //                         <Empty>
    //                             <EmptyHeader>
    //                                 <EmptyDescription>{t("courses.noReview")}</EmptyDescription>
    //                             </EmptyHeader>
    //                         </Empty>
    //                     )}
    //                 </section>
    //
    //                 <section aria-labelledby="published-courses" className="border-t border-border pt-6">
    //                     <div className="mb-3 flex items-center gap-2">
    //                         <BookOpenCheck aria-hidden="true" className="size-4 text-muted-foreground" />
    //                         <h2 className="text-base font-semibold" id="published-courses">
    //                             {t("courses.title")}
    //                         </h2>
    //                     </div>
    //                     {courses.length ? (
    //                         <ul className="divide-y divide-border border-y border-border">
    //                             {courses.map((course) => {
    //                                 const courseVersions = versions.filter((version) => version.course_id === course.id);
    //                                 const relatedOfferings = offerings.filter((offering) =>
    //                                     courseVersions.some((version) => version.id === offering.course_version_id)
    //                                 );
    //                                 return (
    //                                     <li className="py-4" key={course.id}>
    //                                         <div className="flex flex-wrap items-start justify-between gap-4">
    //                                             <div className="min-w-0">
    //                                                 <h3 className="font-semibold">{course.title}</h3>
    //                                                 <p className="mt-1 text-sm text-muted-foreground">
    //                                                     {course.slug} · {courseVersions.length} {t("courses.versions")} ·{" "}
    //                                                     {relatedOfferings.length} {t("courses.offerings")}
    //                                                 </p>
    //                                             </div>
    //                                             <Badge
    //                                                 variant={
    //                                                     course.status === "published"
    //                                                         ? "default"
    //                                                         : course.status === "in_review"
    //                                                           ? "destructive"
    //                                                           : "secondary"
    //                                                 }>
    //                                                 {messages.common[course.status as keyof typeof messages.common] ??
    //                                                     course.status}
    //                                             </Badge>
    //                                         </div>
    //                                         <CourseStatusForm courseId={course.id} currentStatus={course.status} />
    //                                         <div className="mt-3 divide-y divide-border">
    //                                             {relatedOfferings.map((offering) => {
    //                                                 const classInfo = one(offering.classes);
    //                                                 const version = courseVersions.find(
    //                                                     (item) => item.id === offering.course_version_id
    //                                                 );
    //                                                 return (
    //                                                     <div
    //                                                         className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-3"
    //                                                         key={offering.id}>
    //                                                         <span className="flex min-w-0 items-center gap-2 text-sm">
    //                                                             <GraduationCap
    //                                                                 aria-hidden="true"
    //                                                                 className="size-4 shrink-0 text-muted-foreground"
    //                                                             />
    //                                                             {classInfo?.name} · {offering.name} · {version?.title}
    //                                                         </span>
    //                                                         <span className="flex items-center gap-2">
    //                                                             <Badge
    //                                                                 variant={
    //                                                                     offering.status === "active" ? "default" : "destructive"
    //                                                                 }>
    //                                                                 {messages.common[
    //                                                                     offering.status as keyof typeof messages.common
    //                                                                 ] ?? offering.status}
    //                                                             </Badge>
    //                                                             <OfferingStatusForm
    //                                                                 currentStatus={offering.status}
    //                                                                 offeringId={offering.id}
    //                                                             />
    //                                                         </span>
    //                                                     </div>
    //                                                 );
    //                                             })}
    //                                         </div>
    //                                     </li>
    //                                 );
    //                             })}
    //                         </ul>
    //                     ) : (
    //                         <Empty>
    //                             <EmptyHeader>
    //                                 <EmptyDescription>{t("courses.noCourses")}</EmptyDescription>
    //                             </EmptyHeader>
    //                         </Empty>
    //                     )}
    //                 </section>
    //             </div>
    //         </WorkspaceShell>
    //     );
    // ===== 原始 UI 实现结束 =====
}
