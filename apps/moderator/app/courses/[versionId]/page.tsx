/**
 * UI_PLAN = `
 * 页面结构：课程版本审核详情：展示课程与版本状态、课时/任务清单、测验题、编辑者和归属关系、开课情况、审核事件时间线；提供审核通过/退回或状态操作及原因输入。
 * 数据与交互接入：requireAdmin()；读取版本、courses、lessons、tasks、course_editors、offerings、course_review_events、lesson_checks、assessment_questions、profiles；访问时写 audit_events。现有课程动作接 course-actions。
 * `;
 */
export default async function AdminCourseReviewPage({ params }: { params: Promise<{ versionId: string }> }) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const [{ versionId }, { admin, profile }, locale] = await Promise.all([params, requireAdmin(), getLocale()]);
    //     const t = await getTranslations();
    //     const messages = await getMessages();
    //     const nav = [
    //         { label: t("nav.overview"), href: "/", icon: LayoutDashboard },
    //         { label: t("nav.users"), href: "/users", icon: UsersRound },
    //         { label: t("nav.courses"), href: "/courses", icon: BookOpenCheck },
    //         { label: t("nav.runtime"), href: "/runtime", icon: GraduationCap },
    //         { label: t("nav.settings"), href: "/settings", icon: Settings2 },
    //     ];
    //     const { data: version, error } = await admin
    //         .from("course_versions")
    //         .select("id, course_id, version_number, status, title, description, created_by, created_at")
    //         .eq("id", versionId)
    //         .maybeSingle();
    //     if (error || !version) notFound();
    //     const { data: course } = await admin
    //         .from("courses")
    //         .select("id, slug, title, summary, status")
    //         .eq("id", version.course_id)
    //         .maybeSingle();
    //     if (!course) notFound();
    //
    //     const { error: auditError } = await admin.from("audit_events").insert({
    //         actor_id: profile.user_id,
    //         action: version.status === "in_review" ? "admin_review_content_accessed" : "admin_course_content_accessed",
    //         object_type: "course_version",
    //         object_id: version.id,
    //         result: "success",
    //         details: { course_id: course.id, status: version.status },
    //     });
    //     if (auditError) {
    //         return (
    //             <WorkspaceShell activeHref="/courses" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
    //                 <Alert variant="destructive" role="alert">
    //                     <AlertDescription>{t("common.error")}</AlertDescription>
    //                 </Alert>
    //             </WorkspaceShell>
    //         );
    //     }
    //
    //     const [{ data: lessonsData }, { data: tasksData }, { data: editorsData }, { data: offeringData }, { data: reviewHistory }] =
    //         await Promise.all([
    //             admin
    //                 .from("lessons")
    //                 .select("id, slug, title, content_markdown, position, required, available_from")
    //                 .eq("course_version_id", version.id)
    //                 .order("position"),
    //             admin
    //                 .from("tasks")
    //                 .select(
    //                     "id, slug, title, instructions_markdown, position, required, environment_key, available_from, due_at, test_config, grading_rubric"
    //                 )
    //                 .eq("course_version_id", version.id)
    //                 .order("position"),
    //             admin.from("course_editors").select("teacher_id, is_owner").eq("course_id", course.id),
    //             admin
    //                 .from("class_course_offerings")
    //                 .select("id, name, status, classes!inner(name)")
    //                 .eq("course_version_id", version.id),
    //             admin
    //                 .from("course_review_events")
    //                 .select("action, reason, created_at")
    //                 .eq("version_id", version.id)
    //                 .order("created_at", { ascending: false })
    //                 .limit(10),
    //         ]);
    //     const lessons = lessonsData ?? [];
    //     const lessonIds = lessons.map((lesson) => lesson.id);
    //     const { data: checksData } = lessonIds.length
    //         ? await admin.from("lesson_checks").select("id, lesson_id, title, passing_score").in("lesson_id", lessonIds)
    //         : { data: [] };
    //     const checks = checksData ?? [];
    //     const checkIds = checks.map((check) => check.id);
    //     const { data: questionData } = checkIds.length
    //         ? await admin
    //               .from("assessment_questions")
    //               .select("id, check_id, kind, prompt_markdown, points, correct_answer, test_config")
    //               .in("check_id", checkIds)
    //         : { data: [] };
    //     const questions = questionData ?? [];
    //     const teacherIds = [...new Set((editorsData ?? []).map((editor) => editor.teacher_id))];
    //     const { data: teachersData } = teacherIds.length
    //         ? await admin.from("profiles").select("user_id, username, display_name").in("user_id", teacherIds)
    //         : { data: [] };
    //     const teachers = new Map((teachersData ?? []).map((teacher) => [teacher.user_id, teacher.display_name]));
    //     const checkByLesson = new Map(checks.map((check) => [check.lesson_id, check]));
    //     const questionsByCheck = new Map<string, typeof questions>();
    //     for (const question of questions)
    //         questionsByCheck.set(question.check_id, [...(questionsByCheck.get(question.check_id) ?? []), question]);
    //
    //     return (
    //         <WorkspaceShell activeHref="/courses" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
    //             <div className="flex flex-col gap-7">
    //                 <a className={buttonVariants({ variant: "ghost", className: "min-h-10 w-fit" })} href="/courses">
    //                     <ArrowLeft aria-hidden="true" className="size-4" />
    //                     {t("common.back")}
    //                 </a>
    //                 <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
    //                     <div className="min-w-0">
    //                         <p className="text-sm text-muted-foreground">
    //                             {course.slug} · v{version.version_number}
    //                         </p>
    //                         <h1 className="mt-1 text-2xl font-semibold">{version.title}</h1>
    //                         <p className="mt-2 text-sm text-muted-foreground">
    //                             {course.title} · {t("courses.owner")}:{" "}
    //                             {(teachersData ?? []).find((teacher) => teacher.user_id === version.created_by)?.display_name ??
    //                                 "—"}
    //                         </p>
    //                         <p className="mt-2 max-w-3xl text-sm leading-6 whitespace-pre-wrap text-muted-foreground">
    //                             {version.description}
    //                         </p>
    //                     </div>
    //                     <Badge
    //                         variant={
    //                             version.status === "published"
    //                                 ? "default"
    //                                 : version.status === "in_review"
    //                                   ? "destructive"
    //                                   : "secondary"
    //                         }>
    //                         {messages.common[version.status as keyof typeof messages.common] ?? version.status}
    //                     </Badge>
    //                 </header>
    //
    //                 {version.status === "in_review" ? (
    //                     <section aria-labelledby="review-heading" className="border-y border-border py-4">
    //                         <h2 className="mb-2 text-base font-semibold" id="review-heading">
    //                             {t("courses.reviewQueue")}
    //                         </h2>
    //                         <p className="text-sm leading-6 text-muted-foreground">{t("courses.contentAudit")}</p>
    //                         <ReviewCourseForm versionId={version.id} />
    //                     </section>
    //                 ) : null}
    //                 <div className="grid gap-8 xl:grid-cols-2">
    //                     <section aria-labelledby="lesson-review">
    //                         <h2 className="mb-3 text-base font-semibold" id="lesson-review">
    //                             {t("courses.lessons")}
    //                         </h2>
    //                         <div className="divide-y divide-border border-y border-border">
    //                             {lessons.map((lesson) => {
    //                                 const check = checkByLesson.get(lesson.id);
    //                                 const checkQuestions = check ? (questionsByCheck.get(check.id) ?? []) : [];
    //                                 return (
    //                                     <Collapsible className="py-3" key={lesson.id}>
    //                                         <CollapsibleTrigger render={<Button variant="ghost" className="min-h-10" />}>
    //                                             <span>
    //                                                 {lesson.position}. {lesson.title}
    //                                             </span>
    //                                             <span className="text-xs text-muted-foreground">
    //                                                 {lesson.required ? t("courses.required") : t("courses.optional")}
    //                                             </span>
    //                                         </CollapsibleTrigger>
    //                                         <CollapsibleContent keepMounted>
    //                                             <div className="mt-3 flex flex-col gap-4">
    //                                                 <CodeBlock size="sm" className="max-h-96">
    //                                                     <CodeBlockContent wrap className="max-h-96">
    //                                                         {lesson.content_markdown}
    //                                                     </CodeBlockContent>
    //                                                 </CodeBlock>
    //                                                 {check ? (
    //                                                     <div className="border-t border-border pt-3">
    //                                                         <h3 className="text-sm font-semibold">
    //                                                             {check.title} · {check.passing_score}%
    //                                                         </h3>
    //                                                         {checkQuestions.map((question) => (
    //                                                             <Card size="sm" key={question.id} className="mt-2">
    //                                                                 <CardHeader>
    //                                                                     <CardTitle>
    //                                                                         {question.kind}: {question.prompt_markdown}
    //                                                                     </CardTitle>
    //                                                                     <CardDescription>
    //                                                                         {t("courses.version")} · {question.points}
    //                                                                     </CardDescription>
    //                                                                 </CardHeader>
    //                                                                 <CardContent>
    //                                                                     {question.test_config ? (
    //                                                                         <CodeBlock size="sm" className="mt-2">
    //                                                                             <CodeBlockContent>
    //                                                                                 {JSON.stringify(question.test_config, null, 2)}
    //                                                                             </CodeBlockContent>
    //                                                                         </CodeBlock>
    //                                                                     ) : null}
    //                                                                     {question.correct_answer ? (
    //                                                                         <p className="mt-2 text-xs">
    //                                                                             {t("courses.answerKey")}:{" "}
    //                                                                             {JSON.stringify(question.correct_answer)}
    //                                                                         </p>
    //                                                                     ) : null}
    //                                                                 </CardContent>
    //                                                             </Card>
    //                                                         ))}
    //                                                     </div>
    //                                                 ) : null}
    //                                             </div>
    //                                         </CollapsibleContent>
    //                                     </Collapsible>
    //                                 );
    //                             })}
    //                         </div>
    //                     </section>
    //                     <section aria-labelledby="task-review">
    //                         <h2 className="mb-3 text-base font-semibold" id="task-review">
    //                             {t("courses.practiceTasks")}
    //                         </h2>
    //                         <div className="divide-y divide-border border-y border-border">
    //                             {(tasksData ?? []).map((task) => (
    //                                 <Collapsible className="py-3" key={task.id}>
    //                                     <CollapsibleTrigger render={<Button variant="ghost" className="min-h-10" />}>
    //                                         <span>
    //                                             {task.position}. {task.title}
    //                                         </span>
    //                                         <span className="text-xs text-muted-foreground">{task.environment_key}</span>
    //                                     </CollapsibleTrigger>
    //                                     <CollapsibleContent keepMounted>
    //                                         <div className="mt-3 flex flex-col gap-3">
    //                                             <CodeBlock size="sm" className="max-h-72">
    //                                                 <CodeBlockContent wrap className="max-h-72">
    //                                                     {task.instructions_markdown}
    //                                                 </CodeBlockContent>
    //                                             </CodeBlock>
    //                                             <div>
    //                                                 <h3 className="mb-2 text-sm font-semibold">{t("courses.autoTestConfig")}</h3>
    //                                                 <CodeBlock size="sm" className="max-h-80">
    //                                                     <CodeBlockContent className="max-h-80">
    //                                                         {JSON.stringify(task.test_config, null, 2)}
    //                                                     </CodeBlockContent>
    //                                                 </CodeBlock>
    //                                             </div>
    //                                             <div>
    //                                                 <h3 className="mb-2 text-sm font-semibold">{t("courses.gradingRubric")}</h3>
    //                                                 <CodeBlock size="sm">
    //                                                     <CodeBlockContent>
    //                                                         {JSON.stringify(task.grading_rubric, null, 2)}
    //                                                     </CodeBlockContent>
    //                                                 </CodeBlock>
    //                                             </div>
    //                                         </div>
    //                                     </CollapsibleContent>
    //                                 </Collapsible>
    //                             ))}
    //                         </div>
    //                     </section>
    //                 </div>
    //
    //                 <section aria-labelledby="review-history" className="border-t border-border pt-5">
    //                     <h2 className="mb-2 text-sm font-semibold" id="review-history">
    //                         {t("settings.audit")}
    //                     </h2>
    //                     {reviewHistory?.length ? (
    //                         <ul className="divide-y divide-border border-y border-border">
    //                             {reviewHistory.map((event, index) => (
    //                                 <li className="flex flex-wrap gap-3 py-2 text-sm" key={`${event.created_at}-${index}`}>
    //                                     <span>{event.action}</span>
    //                                     {event.reason ? <span className="text-muted-foreground">{event.reason}</span> : null}
    //                                     <time className="ml-auto text-xs text-muted-foreground">
    //                                         {new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(
    //                                             new Date(event.created_at)
    //                                         )}
    //                                     </time>
    //                                 </li>
    //                             ))}
    //                         </ul>
    //                     ) : (
    //                         <Empty>
    //                             <EmptyHeader>
    //                                 <EmptyDescription>{t("settings.noAudit")}</EmptyDescription>
    //                             </EmptyHeader>
    //                         </Empty>
    //                     )}
    //                 </section>
    //                 {version.status === "published" || version.status === "withdrawn" ? (
    //                     <CourseStatusForm courseId={course.id} currentStatus={course.status} />
    //                 ) : null}
    //                 {(offeringData ?? []).length ? (
    //                     <section aria-labelledby="course-offerings" className="border-t border-border pt-5">
    //                         <h2 className="mb-3 text-base font-semibold" id="course-offerings">
    //                             {t("courses.offerings")}
    //                         </h2>
    //                         {(offeringData ?? []).map((offering) => {
    //                             const classInfo = Array.isArray(offering.classes) ? offering.classes[0] : offering.classes;
    //                             return (
    //                                 <div
    //                                     className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-3"
    //                                     key={offering.id}>
    //                                     <span className="flex items-center gap-2 text-sm">
    //                                         <GraduationCap aria-hidden="true" className="size-4 text-muted-foreground" />
    //                                         {classInfo?.name} · {offering.name}
    //                                     </span>
    //                                     <OfferingStatusForm currentStatus={offering.status} offeringId={offering.id} />
    //                                 </div>
    //                             );
    //                         })}
    //                     </section>
    //                 ) : null}
    //             </div>
    //         </WorkspaceShell>
    //     );
    // ===== 原始 UI 实现结束 =====
}
