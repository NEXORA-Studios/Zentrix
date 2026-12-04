// type Profile = {
//     user_id: string;
//     username: string;
//     display_name: string;
//     role: "student" | "teacher" | "admin";
//     status: "active" | "disabled";
//     created_at: string;
// };
// type ManagedClass = { id: string; name: string; timezone: string; status: string; ended_at: string | null; created_at: string };
// type Membership = { id: string; class_id: string; student_id: string; removed_at: string | null };
// type ClassTeacher = { class_id: string; teacher_id: string };

/**
 * UI_PLAN = `
 * 页面结构：用户管理与班级维护工作区：搜索用户/班级；用户状态与账户操作；班级成员、授课教师关系；创建班级、批量 CSV 导入、成员分配、重置密码。
 * 数据与交互接入：profiles/classes 按 query 过滤，class_memberships/class_teachers 汇总关联；接 AccountStatusForm、CreateClassForm、CsvImportForm、MembershipForm、ResetPasswordForm 和 administration actions。
 * `;
 */
export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const [{ admin }, locale, params] = await Promise.all([requireAdmin(), getLocale(), searchParams]);
    //     const t = await getTranslations();
    //     const messages = await getMessages();
    //     const query = (params.q ?? "").trim().slice(0, 80);
    //     const nav = [
    //         { label: t("nav.overview"), href: "/", icon: ShieldCheck },
    //         { label: t("nav.users"), href: "/users", icon: UsersRound },
    //         { label: t("nav.courses"), href: "/courses", icon: GraduationCap },
    //         { label: t("nav.runtime"), href: "/runtime", icon: CircleUserRound },
    //         { label: t("nav.settings"), href: "/settings", icon: CircleUserRound },
    //     ];
    //
    //     let profileQuery = admin
    //         .from("profiles")
    //         .select("user_id, username, display_name, role, status, created_at")
    //         .order("created_at", { ascending: false })
    //         .limit(250);
    //     if (query) profileQuery = profileQuery.or(`username.ilike.%${query}%,display_name.ilike.%${query}%`);
    //     let classQuery = admin
    //         .from("classes")
    //         .select("id, name, timezone, status, ended_at, created_at")
    //         .order("created_at", { ascending: false })
    //         .limit(200);
    //     if (query) classQuery = classQuery.ilike("name", `%${query}%`);
    //     const [{ data: profilesData, error: profilesError }, { data: classesData, error: classesError }] = await Promise.all([
    //         profileQuery,
    //         classQuery,
    //     ]);
    //     const profiles = (profilesData ?? []) as Profile[];
    //     const classes = (classesData ?? []) as ManagedClass[];
    //     const classIds = classes.map((item) => item.id);
    //     const [{ data: memberData }, { data: teacherData }] = await Promise.all([
    //         classIds.length
    //             ? admin.from("class_memberships").select("id, class_id, student_id, removed_at").in("class_id", classIds)
    //             : Promise.resolve({ data: [] }),
    //         classIds.length
    //             ? admin.from("class_teachers").select("class_id, teacher_id").in("class_id", classIds)
    //             : Promise.resolve({ data: [] }),
    //     ]);
    //     const memberships = (memberData ?? []) as Membership[];
    //     const classTeachers = (teacherData ?? []) as ClassTeacher[];
    //     const students = profiles
    //         .filter((item) => item.role === "student" && item.status === "active")
    //         .map(({ user_id, username, display_name }) => ({ user_id, username, display_name }));
    //     const teachers = profiles
    //         .filter((item) => item.role === "teacher" && item.status === "active")
    //         .map(({ user_id, username, display_name }) => ({ user_id, username, display_name }));
    //     const error = profilesError || classesError;
    //
    //     return (
    //         <WorkspaceShell activeHref="/users" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
    //             <div className="flex flex-col gap-8">
    //                 <header className="flex flex-wrap items-end justify-between gap-4">
    //                     <div className="flex flex-col gap-1.5">
    //                         <h1 className="text-2xl font-semibold">{t("users.title")}</h1>
    //                         <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{t("users.subtitle")}</p>
    //                     </div>
    //                     <form action="/users" className="relative w-full sm:w-72">
    //                         <FieldGroup className="min-h-11 flex-row items-end gap-2">
    //                             <Field className="min-w-0 flex-1">
    //                                 <FieldLabel className="sr-only" htmlFor="admin-search">
    //                                     {t("users.username")}
    //                                 </FieldLabel>
    //                                 <Input
    //                                     className="min-h-11 min-w-0"
    //                                     defaultValue={query}
    //                                     id="admin-search"
    //                                     name="q"
    //                                     placeholder={t("users.username")}
    //                                 />
    //                             </Field>
    //                             <Button variant="outline" className="min-h-11" type="submit">
    //                                 {t("users.search")}
    //                             </Button>
    //                         </FieldGroup>
    //                     </form>
    //                 </header>
    //                 {error ? (
    //                     <Alert variant="destructive" role="alert">
    //                         <AlertDescription>{t("common.error")}</AlertDescription>
    //                     </Alert>
    //                 ) : null}
    //
    //                 <section aria-labelledby="account-list-heading">
    //                     <div className="mb-3 flex items-center gap-2">
    //                         <CircleUserRound aria-hidden="true" className="size-4 text-muted-foreground" />
    //                         <h2 className="text-base font-semibold" id="account-list-heading">
    //                             {t("users.accounts")}
    //                         </h2>
    //                     </div>
    //                     {profiles.length ? (
    //                         <div className="overflow-x-auto border-y border-border">
    //                             <Table className="w-full min-w-[54rem] text-left text-sm">
    //                                 <TableHeader>
    //                                     <TableRow className="text-xs text-muted-foreground">
    //                                         <TableHead className="px-3 py-2">{t("users.username")}</TableHead>
    //                                         <TableHead className="px-3 py-2">{t("users.displayName")}</TableHead>
    //                                         <TableHead className="px-3 py-2">{t("users.role")}</TableHead>
    //                                         <TableHead className="px-3 py-2">{t("users.status")}</TableHead>
    //                                         <TableHead className="px-3 py-2">{t("users.created")}</TableHead>
    //                                         <TableHead className="px-3 py-2" />
    //                                     </TableRow>
    //                                 </TableHeader>
    //                                 <TableBody>
    //                                     {profiles.map((person) => (
    //                                         <TableRow className="border-t border-border align-top" key={person.user_id}>
    //                                             <TableCell className="px-3 py-3 font-mono text-xs break-all">
    //                                                 {person.username}
    //                                             </TableCell>
    //                                             <TableCell className="px-3 py-3 font-medium">{person.display_name}</TableCell>
    //                                             <TableCell className="px-3 py-3">
    //                                                 {person.role === "admin"
    //                                                     ? t("role")
    //                                                     : messages.users.roles[person.role as keyof typeof messages.users.roles]}
    //                                             </TableCell>
    //                                             <TableCell className="px-3 py-3">
    //                                                 <Badge variant={person.status === "active" ? "default" : "secondary"}>
    //                                                     {person.status === "active" ? t("common.active") : t("common.disabled")}
    //                                                 </Badge>
    //                                             </TableCell>
    //                                             <TableCell className="px-3 py-3 text-xs text-muted-foreground">
    //                                                 <time dateTime={person.created_at}>
    //                                                     {new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(
    //                                                         new Date(person.created_at)
    //                                                     )}
    //                                                 </time>
    //                                             </TableCell>
    //                                             <TableCell className="px-3 py-3">
    //                                                 <div className="flex min-w-48 flex-col gap-2">
    //                                                     {person.role !== "admin" ? (
    //                                                         <>
    //                                                             <ResetPasswordForm userId={person.user_id} />
    //                                                             <AccountStatusForm
    //                                                                 isActive={person.status === "active"}
    //                                                                 userId={person.user_id}
    //                                                             />
    //                                                         </>
    //                                                     ) : (
    //                                                         <span className="text-xs text-muted-foreground">{t("role")}</span>
    //                                                     )}
    //                                                 </div>
    //                                             </TableCell>
    //                                         </TableRow>
    //                                     ))}
    //                                 </TableBody>
    //                             </Table>
    //                         </div>
    //                     ) : !error ? (
    //                         <Empty>
    //                             <EmptyHeader>
    //                                 <EmptyDescription>{t("users.noUsers")}</EmptyDescription>
    //                             </EmptyHeader>
    //                         </Empty>
    //                     ) : null}
    //                 </section>
    //
    //                 <section aria-labelledby="bulk-import-heading" className="border-t border-border pt-6">
    //                     <div className="mb-2 flex items-center gap-2">
    //                         <UsersRound aria-hidden="true" className="size-4 text-muted-foreground" />
    //                         <h2 className="text-base font-semibold" id="bulk-import-heading">
    //                             {t("users.csvTitle")}
    //                         </h2>
    //                     </div>
    //                     <p className="mb-4 text-sm leading-6 text-muted-foreground">{t("users.csvHint")}</p>
    //                     <CsvImportForm />
    //                 </section>
    //
    //                 <section aria-labelledby="classes-heading" className="border-t border-border pt-6">
    //                     <div className="mb-3 flex items-center gap-2">
    //                         <GraduationCap aria-hidden="true" className="size-4 text-muted-foreground" />
    //                         <h2 className="text-base font-semibold" id="classes-heading">
    //                             {t("users.classes")}
    //                         </h2>
    //                     </div>
    //                     <CreateClassForm
    //                         timezones={[
    //                             "Asia/Shanghai",
    //                             "Asia/Hong_Kong",
    //                             "Asia/Tokyo",
    //                             "UTC",
    //                             "America/Los_Angeles",
    //                             "Europe/London",
    //                         ]}
    //                     />
    //                     {classes.length ? (
    //                         <div className="divide-y divide-border border-b border-border">
    //                             {classes.map((classInfo) => {
    //                                 const currentStudents = memberships
    //                                     .filter((row) => row.class_id === classInfo.id && !row.removed_at)
    //                                     .map((row) => row.student_id);
    //                                 const currentTeachers = classTeachers
    //                                     .filter((row) => row.class_id === classInfo.id)
    //                                     .map((row) => row.teacher_id);
    //                                 return (
    //                                     <Collapsible className="border-t border-border py-4" key={classInfo.id}>
    //                                         <CollapsibleTrigger render={<Button variant="ghost" className="min-h-10" />}>
    //                                             <span>
    //                                                 <strong>{classInfo.name}</strong>
    //                                                 <span className="ml-3 text-sm text-muted-foreground">
    //                                                     {classInfo.timezone} · {classInfo.status}
    //                                                 </span>
    //                                             </span>
    //                                             <span className="text-sm text-muted-foreground">
    //                                                 {currentStudents.length} {t("users.assignStudent")}
    //                                             </span>
    //                                         </CollapsibleTrigger>
    //                                         <CollapsibleContent keepMounted>
    //                                             <MembershipForm
    //                                                 classId={classInfo.id}
    //                                                 currentStudentIds={currentStudents}
    //                                                 currentTeacherIds={currentTeachers}
    //                                                 students={students}
    //                                                 teachers={teachers}
    //                                             />
    //                                         </CollapsibleContent>
    //                                     </Collapsible>
    //                                 );
    //                             })}
    //                         </div>
    //                     ) : (
    //                         <Empty>
    //                             <EmptyHeader>
    //                                 <EmptyDescription>{t("users.noClasses")}</EmptyDescription>
    //                             </EmptyHeader>
    //                         </Empty>
    //                     )}
    //                 </section>
    //             </div>
    //         </WorkspaceShell>
    //     );
    // ===== 原始 UI 实现结束 =====
}
