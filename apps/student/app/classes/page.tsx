// function one<T>(relation: T | T[] | null | undefined): T | null {
//     if (Array.isArray(relation)) return relation[0] ?? null;
//     return relation ?? null;
// }

/**
 * UI_PLAN = `
 * 页面结构：班级列表：展示学生所属班级名称、教师/课程关联与班级状态；空列表和加载/错误状态。
 * 数据与交互接入：数据由 class_memberships 联查 classes 取得，profile.user_id 是当前学生；使用现有 locale 文案。
 * `;
 */
export default async function StudentClassesPage() {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const [{ supabase, profile }, locale] = await Promise.all([requireStudent(), getLocale()]);
    //     const t = await getTranslations();
    //     const nav = [
    //         { label: t("nav.home"), href: "/", icon: GraduationCap },
    //         { label: t("nav.courses"), href: "/courses", icon: CalendarDays },
    //         { label: t("nav.classes"), href: "/classes", icon: UsersRound },
    //         { label: t("nav.profile"), href: "/profile", icon: CircleUserRound },
    //     ];
    //     const { data: memberships, error } = await supabase
    //         .from("class_memberships")
    //         .select("id, assigned_at, class_id, classes!inner(id, name, timezone, status)")
    //         .eq("student_id", profile.user_id)
    //         .is("removed_at", null)
    //         .order("assigned_at", { ascending: false });
    //
    //     return (
    //         <WorkspaceShell activeHref="/classes" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
    //             <div className="flex flex-col gap-7">
    //                 <header className="flex flex-col gap-1.5">
    //                     <h1 className="text-2xl font-semibold">{t("classes.title")}</h1>
    //                     <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{t("classes.subtitle")}</p>
    //                 </header>
    //                 {error ? (
    //                     <Alert variant="destructive" role="alert">
    //                         <AlertDescription>{t("common.error")}</AlertDescription>
    //                     </Alert>
    //                 ) : memberships?.length ? (
    //                     <ul className="divide-y divide-border border-y border-border">
    //                         {memberships.map((membership) => {
    //                             const classInfo = one(membership.classes);
    //                             if (!classInfo) return null;
    //                             const label =
    //                                 classInfo.status === "completed"
    //                                     ? t("classes.completed")
    //                                     : classInfo.status === "disabled"
    //                                       ? t("common.unavailable")
    //                                       : t("classes.active");
    //                             return (
    //                                 <li className="flex flex-wrap items-center justify-between gap-4 py-4" key={membership.id}>
    //                                     <div className="flex min-w-0 items-start gap-3">
    //                                         <span className="grid size-10 shrink-0 place-items-center rounded-md bg-secondary text-secondary-foreground">
    //                                             <UsersRound aria-hidden="true" className="size-5" />
    //                                         </span>
    //                                         <div className="min-w-0">
    //                                             <h2 className="font-semibold">{classInfo.name}</h2>
    //                                             <p className="mt-1 text-sm text-muted-foreground">
    //                                                 {t("classes.timezone")}: {classInfo.timezone}
    //                                             </p>
    //                                         </div>
    //                                     </div>
    //                                     <Badge variant="secondary">{label}</Badge>
    //                                 </li>
    //                             );
    //                         })}
    //                     </ul>
    //                 ) : (
    //                     <Empty>
    //                         <EmptyHeader>
    //                             <EmptyDescription>{t("classes.empty")}</EmptyDescription>
    //                         </EmptyHeader>
    //                     </Empty>
    //                 )}
    //             </div>
    //         </WorkspaceShell>
    //     );
    // ===== 原始 UI 实现结束 =====
}
