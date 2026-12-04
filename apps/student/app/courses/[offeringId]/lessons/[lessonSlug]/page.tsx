// function one<T>(relation: T | T[] | null | undefined): T | null {
//     if (Array.isArray(relation)) return relation[0] ?? null;
//     return relation ?? null;
// }

// type LessonAccess = {
//     lesson_id: string;
//     is_open: boolean;
//     opens_at: string | null;
//     prerequisites_remaining: number;
// };

// type AssessmentQuestion = {
//     id: string;
//     kind: "single_choice" | "multiple_choice" | "boolean" | "python";
//     prompt_markdown: string;
//     options: { id: string; label: string }[];
//     points: number;
//     position: number;
// };
// type ObjectiveQuestion = Omit<AssessmentQuestion, "kind"> & { kind: "single_choice" | "multiple_choice" | "boolean" };

// function formatDate(value: string, locale: string, timezone: string) {
//     try {
//         return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: timezone }).format(
//             new Date(value)
//         );
//     } catch {
//         return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(value));
//     }
// }

/**
 * UI_PLAN = `
 * 页面结构：课时阅读页：课程/班级面包屑、课时标题与 Markdown 内容、附件下载、上一课/下一课导航；若有测验则展示题目、作答与结果。
 * 数据与交互接入：已校验 offering、lesson 和访问权限；get_lesson_content、lesson_checks、assessment_questions 提供内容；course-content Storage 生成附件链接；访问时 upsert learning_records。测验接 LessonCheckForm 与 lesson-check action。
 * `;
 */
export default async function LessonPage({ params }: { params: Promise<{ offeringId: string; lessonSlug: string }> }) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const [{ offeringId, lessonSlug }, { supabase, profile }, locale] = await Promise.all([
    //         params,
    //         requireStudent(),
    //         getLocale(),
    //     ]);
    //     const t = await getTranslations();
    //     const nav = [
    //         { label: t("nav.home"), href: "/", icon: CheckCircle2 },
    //         { label: t("nav.courses"), href: "/courses", icon: CheckCircle2 },
    //         { label: t("nav.classes"), href: "/classes", icon: CheckCircle2 },
    //         { label: t("nav.profile"), href: "/profile", icon: CheckCircle2 },
    //     ];
    //
    //     const { data: offering } = await supabase
    //         .from("class_course_offerings")
    //         .select("id, name, timezone, course_version_id, classes!inner(id, name), course_versions!inner(title)")
    //         .eq("id", offeringId)
    //         .maybeSingle();
    //     if (!offering) notFound();
    //
    //     const { data: lesson } = await supabase
    //         .from("lessons")
    //         .select("id, course_version_id, slug, title, position, required")
    //         .eq("course_version_id", offering.course_version_id)
    //         .eq("slug", lessonSlug)
    //         .maybeSingle();
    //     if (!lesson) notFound();
    //
    //     const { data: accessData } = await supabase.rpc("get_offering_lesson_access", { p_offering_id: offeringId });
    //     const access = ((accessData ?? []) as LessonAccess[]).find((item) => item.lesson_id === lesson.id);
    //     if (!access) notFound();
    //
    //     const version = one(offering.course_versions);
    //     const classInfo = one(offering.classes);
    //     const { data: progress } = await supabase
    //         .from("learning_records")
    //         .select("completed_at")
    //         .eq("student_id", profile.user_id)
    //         .eq("offering_id", offeringId)
    //         .eq("lesson_id", lesson.id)
    //         .maybeSingle();
    //
    //     if (!access.is_open) {
    //         return (
    //             <WorkspaceShell activeHref="/courses" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
    //                 <div className="flex flex-col gap-6">
    //                     <a
    //                         className={buttonVariants({ variant: "ghost", className: "min-h-10 w-fit" })}
    //                         href={`/courses/${offeringId}`}>
    //                         <ArrowLeft aria-hidden="true" className="size-4" />
    //                         {t("lesson.back")}
    //                     </a>
    //                     <section aria-labelledby="locked-title" className="border-y border-border py-7">
    //                         <div className="flex items-start gap-3">
    //                             <LockKeyhole aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
    //                             <div>
    //                                 <p className="text-sm text-muted-foreground">{classInfo?.name ?? offering.name}</p>
    //                                 <h1 className="mt-1 text-xl font-semibold" id="locked-title">
    //                                     {lesson.title}
    //                                 </h1>
    //                                 <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
    //                                     {access.prerequisites_remaining > 0 ? t("lesson.lockedPrerequisite") : t("home.locked")}
    //                                 </p>
    //                                 {access.opens_at && new Date(access.opens_at) > new Date() ? (
    //                                     <p className="mt-2 text-sm text-muted-foreground">
    //                                         {t("lesson.opensAt")}: {formatDate(access.opens_at, locale, offering.timezone)}
    //                                     </p>
    //                                 ) : null}
    //                             </div>
    //                         </div>
    //                     </section>
    //                 </div>
    //             </WorkspaceShell>
    //         );
    //     }
    //
    //     const [{ data: content }, { data: check }] = await Promise.all([
    //         supabase.rpc("get_lesson_content", { p_offering_id: offeringId, p_lesson_id: lesson.id }),
    //         supabase.from("lesson_checks").select("id, title, passing_score").eq("lesson_id", lesson.id).maybeSingle(),
    //     ]);
    //     const { data: questionData } = check
    //         ? await supabase
    //               .from("assessment_questions")
    //               .select("id, kind, prompt_markdown, options, points, position")
    //               .eq("check_id", check.id)
    //               .order("position")
    //         : { data: [] };
    //     const questions = (questionData ?? []) as AssessmentQuestion[];
    //     const hasProgrammingQuestion = questions.some((question) => question.kind === "python");
    //     const quizQuestions = questions.filter((question): question is ObjectiveQuestion => question.kind !== "python");
    //     const courseTitle = version?.title ?? offering.name;
    //
    //     if (content === null || content === undefined) {
    //         return (
    //             <WorkspaceShell activeHref="/courses" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
    //                 <Alert variant="destructive" role="alert">
    //                     <AlertDescription>{t("lesson.loadError")}</AlertDescription>
    //                 </Alert>
    //             </WorkspaceShell>
    //         );
    //     }
    //
    //     const courseAssetFolder = `course/${lesson.course_version_id}/lesson/${lesson.id}`;
    //     const { data: assetEntries } = await supabase.storage.from("course-content").list(courseAssetFolder, {
    //         limit: 100,
    //         sortBy: { column: "name", order: "asc" },
    //     });
    //     const courseAssets = (
    //         await Promise.all(
    //             (assetEntries ?? [])
    //                 .filter((file) => file.id)
    //                 .map(async (file) => {
    //                     const { data, error } = await supabase.storage
    //                         .from("course-content")
    //                         .createSignedUrl(`${courseAssetFolder}/${file.name}`, 60);
    //                     return error || !data?.signedUrl ? null : { name: file.name, href: data.signedUrl };
    //                 })
    //         )
    //     ).filter((file): file is { name: string; href: string } => file !== null);
    //
    //     await supabase.from("learning_records").upsert(
    //         {
    //             student_id: profile.user_id,
    //             offering_id: offeringId,
    //             lesson_id: lesson.id,
    //             last_accessed_at: new Date().toISOString(),
    //         },
    //         { onConflict: "student_id,offering_id,lesson_id" }
    //     );
    //
    //     return (
    //         <WorkspaceShell activeHref="/courses" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
    //             <div className="mx-auto flex w-full max-w-5xl flex-col gap-7">
    //                 <a
    //                     className={buttonVariants({ variant: "ghost", className: "min-h-10 w-fit" })}
    //                     href={`/courses/${offeringId}`}>
    //                     <ArrowLeft aria-hidden="true" className="size-4" />
    //                     {t("lesson.back")}
    //                 </a>
    //                 <header className="flex flex-col gap-1 border-b border-border pb-5">
    //                     <p className="text-sm text-muted-foreground">
    //                         {courseTitle} · {classInfo?.name ?? offering.name}
    //                     </p>
    //                     <h1 className="text-2xl font-semibold">{lesson.title}</h1>
    //                     {progress?.completed_at ? <Badge className="mt-1">{t("lesson.passed")}</Badge> : null}
    //                 </header>
    //                 <Alert role="note" className="md:hidden">
    //                     <AlertDescription>{t("lesson.computerOnly")}</AlertDescription>
    //                 </Alert>
    //                 <article aria-label={lesson.title} className="hidden max-w-3xl md:block">
    //                     <MarkdownContent source={content} />
    //                 </article>
    //                 {courseAssets.length ? (
    //                     <section aria-labelledby="lesson-files-heading" className="hidden border-t border-border pt-6 md:block">
    //                         <h2 className="mb-3 text-base font-semibold" id="lesson-files-heading">
    //                             {t("lesson.files")}
    //                         </h2>
    //                         <ul className="grid gap-2">
    //                             {courseAssets.map((file) => (
    //                                 <li key={file.name}>
    //                                     <Attachment className="w-full">
    //                                         <AttachmentMedia>
    //                                             <Download aria-hidden="true" />
    //                                         </AttachmentMedia>
    //                                         <AttachmentContent>
    //                                             <AttachmentTitle className="break-all whitespace-normal">
    //                                                 {file.name}
    //                                             </AttachmentTitle>
    //                                         </AttachmentContent>
    //                                         <AttachmentTrigger
    //                                             aria-label={file.name}
    //                                             render={<a href={file.href} rel="noreferrer" target="_blank" />}
    //                                         />
    //                                     </Attachment>
    //                                 </li>
    //                             ))}
    //                         </ul>
    //                     </section>
    //                 ) : null}
    //                 {check ? (
    //                     <section aria-labelledby="check-heading" className="hidden border-t border-border pt-6 md:block">
    //                         <div className="mb-5">
    //                             <h2 className="text-lg font-semibold" id="check-heading">
    //                                 {check.title || t("lesson.check")}
    //                             </h2>
    //                             <p className="mt-1 text-sm text-muted-foreground">{t("lesson.check")}</p>
    //                         </div>
    //                         {hasProgrammingQuestion ? (
    //                             <Alert role="note" className="mb-4">
    //                                 <AlertDescription>{t("lesson.programmingCheck")}</AlertDescription>
    //                             </Alert>
    //                         ) : null}
    //                         {quizQuestions.length && !hasProgrammingQuestion ? (
    //                             <LessonCheckForm
    //                                 checkId={check.id}
    //                                 lessonPath={lessonSlug}
    //                                 offeringId={offeringId}
    //                                 questions={quizQuestions.map((question) => ({
    //                                     ...question,
    //                                     prompt: <MarkdownContent source={question.prompt_markdown} />,
    //                                 }))}
    //                             />
    //                         ) : !hasProgrammingQuestion ? (
    //                             <Empty>
    //                                 <EmptyHeader>
    //                                     <EmptyDescription>{t("lesson.emptyCheck")}</EmptyDescription>
    //                                 </EmptyHeader>
    //                             </Empty>
    //                         ) : null}
    //                     </section>
    //                 ) : (
    //                     <Empty>
    //                         <EmptyHeader>
    //                             <EmptyDescription>{t("lesson.emptyCheck")}</EmptyDescription>
    //                         </EmptyHeader>
    //                     </Empty>
    //                 )}
    //             </div>
    //         </WorkspaceShell>
    //     );
    // ===== 原始 UI 实现结束 =====
}
