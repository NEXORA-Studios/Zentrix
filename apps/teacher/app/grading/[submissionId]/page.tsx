// function one<T>(relation: T | T[] | null | undefined): T | null {
//     if (Array.isArray(relation)) return relation[0] ?? null;
//     return relation ?? null;
// }

// function formatDate(value: string, locale: string, timezone: string) {
//     try {
//         return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: timezone }).format(
//             new Date(value)
//         );
//     } catch {
//         return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(value));
//     }
// }

// type Run = { id: string; status: string; score: number | null; public_result: unknown; created_at: string };
// type Grade = {
//     id: string;
//     score: number;
//     feedback: string;
//     decision: string;
//     reason: string | null;
//     created_at: string;
//     rubric: unknown;
// };
// type NotebookCell = { id: string; cell_type: "code" | "markdown"; source: string | string[] };
// function readCells(value: unknown): NotebookCell[] {
//     if (!value || typeof value !== "object" || !Array.isArray((value as { cells?: unknown }).cells)) return [];
//     return (value as { cells: unknown[] }).cells.flatMap((cell, index) => {
//         if (!cell || typeof cell !== "object") return [];
//         const item = cell as { id?: unknown; cell_type?: unknown; source?: unknown };
//         if (item.cell_type !== "code" && item.cell_type !== "markdown") return [];
//         const source =
//             typeof item.source === "string"
//                 ? item.source
//                 : Array.isArray(item.source)
//                   ? item.source.filter((line): line is string => typeof line === "string")
//                   : "";
//         return [{ id: typeof item.id === "string" ? item.id : `cell-${index}`, cell_type: item.cell_type, source }];
//     });
// }

/**
 * UI_PLAN = `
 * 页面结构：单次提交批改：学生与任务信息、提交时间/状态、笔记本快照（Markdown/代码单元）、测试运行和历史评分；评分表包含分数、评语、决定及理由。
 * 数据与交互接入：按 submissionId 查询提交；teacher_get_submission_task、profiles、test_runs、grade_feedback、notebook_workspaces 提供详情；无记录时 notFound。评分接 GradeSubmissionForm 和 teaching action。
 * `;
 */
export default async function TeacherSubmissionPage({ params }: { params: Promise<{ submissionId: string }> }) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const [{ submissionId }, { supabase }, locale] = await Promise.all([params, requireTeacher(), getLocale()]);
    //     const t = await getTranslations();
    //     const messages = await getMessages();
    //     const nav = [
    //         { label: t("nav.overview"), href: "/", icon: LayoutDashboard },
    //         { label: t("nav.courses"), href: "/courses", icon: BookOpenCheck },
    //         { label: t("nav.classes"), href: "/classes", icon: GraduationCap },
    //         { label: t("nav.grading"), href: "/grading", icon: ClipboardCheck },
    //         { label: t("nav.settings"), href: "/settings", icon: Settings2 },
    //     ];
    //     const { data: submission, error } = await supabase
    //         .from("submission_snapshots")
    //         .select(
    //             "id, student_id, offering_id, task_id, document_snapshot, environment_key, status, created_at, class_course_offerings!inner(id, class_id, name, timezone, course_version_id)"
    //         )
    //         .eq("id", submissionId)
    //         .maybeSingle();
    //     if (error || !submission) notFound();
    //     const offering = one(submission.class_course_offerings);
    //     const [profileResult, taskResult, runsResult, gradesResult, workspaceResult] = await Promise.all([
    //         supabase.from("profiles").select("user_id, username, display_name").eq("user_id", submission.student_id).maybeSingle(),
    //         supabase.rpc("teacher_get_submission_task", { p_submission_id: submission.id }).maybeSingle(),
    //         supabase
    //             .from("test_runs")
    //             .select("id, status, score, public_result, created_at")
    //             .eq("submission_id", submission.id)
    //             .order("created_at", { ascending: false }),
    //         supabase
    //             .from("grade_feedback")
    //             .select("id, score, feedback, decision, reason, created_at, rubric")
    //             .eq("submission_id", submission.id)
    //             .order("created_at", { ascending: false }),
    //         supabase
    //             .from("notebook_workspaces")
    //             .select("document, revision, updated_at")
    //             .eq("student_id", submission.student_id)
    //             .eq("offering_id", submission.offering_id)
    //             .eq("task_id", submission.task_id)
    //             .maybeSingle(),
    //     ]);
    //     const task = taskResult.data as {
    //         title: string;
    //         instructions_markdown: string;
    //         grading_rubric: { criteria: { id: string; label: string; max_score: number }[] };
    //         auto_test_weight: number;
    //         manual_weight: number;
    //         passing_score: number;
    //     } | null;
    //     if (!task || !offering) notFound();
    //     const runs = (runsResult.data ?? []) as Run[];
    //     const grades = (gradesResult.data ?? []) as Grade[];
    //     const latestRun = runs[0];
    //     const cells = readCells(workspaceResult.data?.document ?? submission.document_snapshot);
    //
    //     return (
    //         <WorkspaceShell activeHref="/grading" items={nav} roleLabel={t("role")} workspace={t("workspace")}>
    //             <div className="flex flex-col gap-7">
    //                 <a className={buttonVariants({ variant: "ghost", className: "min-h-10 w-fit" })} href="/grading">
    //                     <ArrowLeft aria-hidden="true" className="size-4" />
    //                     {t("common.back")}
    //                 </a>
    //                 <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
    //                     <div className="min-w-0">
    //                         <p className="text-sm text-muted-foreground">{offering.name}</p>
    //                         <h1 className="mt-1 text-2xl font-semibold">{task.title}</h1>
    //                         <p className="mt-2 text-sm text-muted-foreground">
    //                             {t("gradingPage.student")}:{" "}
    //                             {profileResult.data?.display_name ?? profileResult.data?.username ?? "—"}
    //                         </p>
    //                         <p className="mt-1 text-xs text-muted-foreground">
    //                             {formatDate(submission.created_at, locale, offering.timezone)} · {submission.environment_key}
    //                         </p>
    //                     </div>
    //                     <Badge variant="secondary">{submission.status}</Badge>
    //                 </header>
    //
    //                 <section aria-labelledby="instruction-heading" className="max-w-3xl">
    //                     <h2 className="mb-3 text-base font-semibold" id="instruction-heading">
    //                         {t("coursesPage.taskForm.instructions")}
    //                     </h2>
    //                     <MarkdownPreview source={task.instructions_markdown} />
    //                 </section>
    //                 <section aria-labelledby="snapshot-heading" className="flex flex-col gap-3">
    //                     <h2 className="text-base font-semibold" id="snapshot-heading">
    //                         {t("gradingPage.submission")}
    //                     </h2>
    //                     {cells.map((cell, index) => (
    //                         <Card key={cell.id}>
    //                             <CardHeader>
    //                                 <CardTitle className="flex items-center justify-between">
    //                                     {cell.cell_type === "code" ? `Python ${index + 1}` : `Markdown ${index + 1}`}
    //                                 </CardTitle>
    //                             </CardHeader>
    //                             <CardContent>
    //                                 {cell.cell_type === "markdown" ? (
    //                                     <div className="p-4">
    //                                         <MarkdownPreview
    //                                             source={Array.isArray(cell.source) ? cell.source.join("") : cell.source}
    //                                         />
    //                                     </div>
    //                                 ) : (
    //                                     <CodeBlock>
    //                                         <CodeBlockContent>
    //                                             {Array.isArray(cell.source) ? cell.source.join("") : cell.source}
    //                                         </CodeBlockContent>
    //                                     </CodeBlock>
    //                                 )}
    //                             </CardContent>
    //                         </Card>
    //                     ))}
    //                 </section>
    //
    //                 <section aria-labelledby="test-heading" className="border-t border-border pt-6">
    //                     <h2 className="mb-3 text-base font-semibold" id="test-heading">
    //                         {t("gradingPage.test")}
    //                     </h2>
    //                     {latestRun ? (
    //                         <>
    //                             <div className="flex flex-wrap items-center gap-3 border-y border-border py-3 text-sm">
    //                                 <Badge
    //                                     variant={
    //                                         latestRun.status === "passed"
    //                                             ? "default"
    //                                             : latestRun.status === "system_failure"
    //                                               ? "destructive"
    //                                               : "secondary"
    //                                     }>
    //                                     {messages.gradingPage.testStatus[
    //                                         latestRun.status as keyof typeof messages.gradingPage.testStatus
    //                                     ] ?? t("common.unavailable")}
    //                                 </Badge>
    //                                 <span>
    //                                     {t("gradingPage.score")}: {latestRun.score === null ? "—" : `${latestRun.score}%`}
    //                                 </span>
    //                                 <time className="text-xs text-muted-foreground">
    //                                     {formatDate(latestRun.created_at, locale, offering.timezone)}
    //                                 </time>
    //                                 {latestRun.status === "system_failure" ? (
    //                                     <span className="text-sm text-muted-foreground">{t("gradingPage.failure")}</span>
    //                                 ) : null}
    //                             </div>
    //                             {latestRun.public_result &&
    //                             typeof latestRun.public_result === "object" &&
    //                             Object.keys(latestRun.public_result as Record<string, unknown>).length ? (
    //                                 <CodeBlock size="sm">
    //                                     <CodeBlockContent wrap className="max-h-64" aria-label={t("gradingPage.testDetails")}>
    //                                         {JSON.stringify(latestRun.public_result, null, 2)}
    //                                     </CodeBlockContent>
    //                                 </CodeBlock>
    //                             ) : null}
    //                         </>
    //                     ) : (
    //                         <Empty>
    //                             <EmptyHeader>
    //                                 <EmptyDescription>{t("gradingPage.failure")}</EmptyDescription>
    //                             </EmptyHeader>
    //                         </Empty>
    //                     )}
    //                 </section>
    //
    //                 {latestRun && latestRun.score !== null && submission.status === "completed" ? (
    //                     <section aria-labelledby="grade-heading" className="border-t border-border pt-6">
    //                         <h2 className="mb-4 text-base font-semibold" id="grade-heading">
    //                             {t("gradingPage.detail")}
    //                         </h2>
    //                         <GradeSubmissionForm
    //                             autoScore={latestRun.score}
    //                             autoWeight={task.auto_test_weight}
    //                             manualWeight={task.manual_weight}
    //                             passingScore={task.passing_score}
    //                             rubric={task.grading_rubric}
    //                             submissionId={submission.id}
    //                         />
    //                     </section>
    //                 ) : null}
    //
    //                 <section aria-labelledby="history-heading" className="border-t border-border pt-6">
    //                     <h2 className="mb-3 text-base font-semibold" id="history-heading">
    //                         {t("gradingPage.feedbackHistory")}
    //                     </h2>
    //                     {grades.length ? (
    //                         <ol className="divide-y divide-border border-y border-border">
    //                             {grades.map((grade) => (
    //                                 <li className="py-4" key={grade.id}>
    //                                     <div className="flex flex-wrap justify-between gap-2">
    //                                         <span className="font-medium">
    //                                             {grade.decision === "passed"
    //                                                 ? t("gradingPage.passed")
    //                                                 : t("gradingPage.needsRevision")}{" "}
    //                                             · {grade.score}%
    //                                         </span>
    //                                         <time className="text-xs text-muted-foreground">
    //                                             {formatDate(grade.created_at, locale, offering.timezone)}
    //                                         </time>
    //                                     </div>
    //                                     <p className="mt-2 text-sm leading-6 whitespace-pre-wrap">{grade.feedback}</p>
    //                                     {grade.reason ? (
    //                                         <p className="mt-2 text-sm text-muted-foreground">
    //                                             {t("gradingPage.reason")}: {grade.reason}
    //                                         </p>
    //                                     ) : null}
    //                                 </li>
    //                             ))}
    //                         </ol>
    //                     ) : (
    //                         <Empty>
    //                             <EmptyHeader>
    //                                 <EmptyDescription>{t("gradingPage.empty")}</EmptyDescription>
    //                             </EmptyHeader>
    //                         </Empty>
    //                     )}
    //                 </section>
    //             </div>
    //         </WorkspaceShell>
    //     );
    // ===== 原始 UI 实现结束 =====
}
