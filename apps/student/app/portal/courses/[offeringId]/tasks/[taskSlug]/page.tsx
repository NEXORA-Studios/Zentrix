import Link from "@/components/student-link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock3, LockKeyhole } from "lucide-react";

import type { StudentTaskDetail } from "@zentrix/package-api_client/types";
import { ApiClientError } from "@zentrix/package-api_client";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { Alert, AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { buttonVariants } from "@zentrix/package-shadcn_ui/components/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@zentrix/package-shadcn_ui/components/collapsible";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";
import { cn } from "@zentrix/package-shadcn_ui/lib/utils";
import { MarkdownContent } from "@/components/markdown-content";
import { NotebookEditor } from "@/components/notebook-editor";
import { requireStudent } from "@/lib/student-session";

function formatDate(value: string | null, timezone: string) {
    if (!value) return null;
    try {
        return new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "short", timeZone: timezone }).format(
            new Date(value)
        );
    } catch {
        return new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
    }
}

function submissionStatus(status: string) {
    switch (status) {
        case "queued":
            return { label: "等待评分", variant: "secondary" as const };
        case "running":
            return { label: "评分中", variant: "secondary" as const };
        case "completed":
            return { label: "评分完成", variant: "secondary" as const };
        case "passed":
            return { label: "通过", variant: "default" as const };
        case "failed":
            return { label: "未通过", variant: "outline" as const };
        case "timeout":
            return { label: "运行超时", variant: "destructive" as const };
        case "resource_limit":
            return { label: "运行消耗过大", variant: "destructive" as const };
        case "system_failure":
            return { label: "暂时无法评分", variant: "destructive" as const };
        default:
            return { label: "结果待更新", variant: "outline" as const };
    }
}

function publicTests(value: unknown): { name: string; passed: boolean }[] {
    if (!value || typeof value !== "object" || !("public_tests" in value) || !Array.isArray(value.public_tests)) return [];
    return value.public_tests.filter(
        (test): test is { name: string; passed: boolean } =>
            !!test && typeof test === "object" && typeof test.name === "string" && typeof test.passed === "boolean"
    );
}

function TaskClosed({ task, offeringId, timezone }: { task: StudentTaskDetail["task"]; offeringId: string; timezone: string }) {
    const openAt = formatDate(task.availableFrom, timezone);
    return (
        <div className="mx-auto flex w-full flex-col gap-8 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <Link
                className={cn(buttonVariants({ variant: "ghost", className: "min-h-11 w-fit px-2" }))}
                href={`/portal/courses/${offeringId}`}>
                <ArrowLeft aria-hidden="true" data-icon="inline-start" />
                返回课程
            </Link>
            <Empty className="min-h-72 rounded-xl border border-dashed">
                <EmptyHeader>
                    <span className="mb-2 grid size-12 place-items-center rounded-xl bg-muted text-muted-foreground">
                        <LockKeyhole aria-hidden="true" />
                    </span>
                    <EmptyTitle>{task.title}</EmptyTitle>
                    <EmptyDescription>{openAt ? `此实训将于 ${openAt} 开放。` : "此实训尚未开放。"}</EmptyDescription>
                </EmptyHeader>
            </Empty>
        </div>
    );
}

function TaskActivity({ detail }: { detail: StudentTaskDetail }) {
    const tests = [...detail.testRuns].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const feedback = [...detail.feedback].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const latestTestBySubmission = new Map<string, string>();
    for (const test of tests) {
        if (!latestTestBySubmission.has(test.submissionId)) latestTestBySubmission.set(test.submissionId, test.id);
    }

    return (
        <div className="grid gap-8 2xl:grid-cols-3">
            <section aria-labelledby="submissions-title" className="flex min-w-0 flex-col gap-4">
                <div>
                    <h2 className="text-lg font-semibold" id="submissions-title">
                        提交记录
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        查看已提交实训的处理进度。未批改的重复提交会覆盖旧记录。
                    </p>
                </div>
                {detail.submissions.length ? (
                    <ul className="flex flex-col divide-y divide-border border-y">
                        {detail.submissions.map((submission) => {
                            const status = submissionStatus(submission.status);
                            return (
                                <li className="flex items-center justify-between gap-3 py-3" key={submission.id}>
                                    <div className="flex min-w-0 flex-col gap-1">
                                        <Badge className="w-fit" variant={status.variant}>
                                            {status.label}
                                        </Badge>
                                        <time className="text-xs text-muted-foreground" dateTime={submission.createdAt}>
                                            {formatDate(submission.createdAt, detail.timezone)}
                                        </time>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <Empty className="min-h-36 rounded-lg border border-dashed">
                        <EmptyHeader>
                            <EmptyTitle>还没有提交记录</EmptyTitle>
                            <EmptyDescription>提交实训后，处理进度会显示在这里。</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                )}
            </section>

            <section aria-labelledby="tests-title" className="flex min-w-0 flex-col gap-4">
                <div>
                    <h2 className="text-lg font-semibold" id="tests-title">
                        评分结果
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">提交实训后，可在这里查看得分与测试反馈。</p>
                </div>
                {tests.length ? (
                    <ul className="flex flex-col divide-y divide-border border-y">
                        {tests.map((test) => {
                            const status = submissionStatus(test.status);
                            return (
                                <li className="flex items-center justify-between gap-3 py-3" key={test.id}>
                                    <div className="flex min-w-0 flex-col gap-1">
                                        <Badge className="w-fit" variant={status.variant}>
                                            {status.label}
                                        </Badge>
                                        <time className="text-xs text-muted-foreground" dateTime={test.createdAt}>
                                            {formatDate(test.createdAt, detail.timezone)}
                                        </time>
                                    </div>
                                    <span className="shrink-0 font-medium tabular-nums">
                                        {test.score === null ? "—" : `${test.score}%`}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <Empty className="min-h-36 rounded-lg border border-dashed">
                        <EmptyHeader>
                            <EmptyTitle>等待评分结果</EmptyTitle>
                            <EmptyDescription>评分完成后，得分和测试反馈会显示在这里。</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                )}
                {tests
                    .filter((test) => test.publicResult && latestTestBySubmission.get(test.submissionId) === test.id)
                    .map((test) => {
                        const results = publicTests(test.publicResult);
                        const status = submissionStatus(test.status);
                        return (
                            <Collapsible className="rounded-lg border p-3" key={`${test.id}-public-result`}>
                                <CollapsibleTrigger className="min-h-11 w-full text-start font-medium">
                                    公开测试反馈
                                </CollapsibleTrigger>
                                <CollapsibleContent>
                                    {results.length ? (
                                        <ul className="flex flex-col gap-2 pt-3 text-sm">
                                            {results.map((result, index) => (
                                                <li className="flex items-start justify-between gap-3" key={index}>
                                                    <span className="min-w-0 wrap-anywhere">{result.name}</span>
                                                    <Badge
                                                        className="shrink-0"
                                                        variant={result.passed ? "secondary" : "outline"}>
                                                        {result.passed ? "通过" : "未通过"}
                                                    </Badge>
                                                </li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <p className="pt-3 text-sm text-muted-foreground">
                                            {status.label}。暂无公开测试用例结果。
                                        </p>
                                    )}
                                </CollapsibleContent>
                            </Collapsible>
                        );
                    })}
            </section>

            <section aria-labelledby="teacher-feedback-title" className="flex min-w-0 flex-col gap-4">
                <div>
                    <h2 className="text-lg font-semibold" id="teacher-feedback-title">
                        教师反馈
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">结合反馈继续完善你的实践。</p>
                </div>
                {feedback.length ? (
                    <ul className="flex flex-col divide-y divide-border border-y">
                        {feedback.map((item) => (
                            <li className="flex flex-col gap-2 py-3" key={item.id}>
                                <div className="flex items-center justify-between gap-3">
                                    <Badge variant={item.decision === "passed" ? "secondary" : "outline"}>
                                        {item.decision === "passed" ? "审核通过" : "需要修改"}
                                    </Badge>
                                    <span className="font-semibold tabular-nums">{item.score}%</span>
                                </div>
                                {item.feedback ? (
                                    <p className="text-sm leading-6 text-muted-foreground">{item.feedback}</p>
                                ) : null}
                                <time className="text-xs text-muted-foreground" dateTime={item.createdAt}>
                                    {formatDate(item.createdAt, detail.timezone)}
                                </time>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <Empty className="min-h-36 rounded-lg border border-dashed">
                        <EmptyHeader>
                            <EmptyTitle>还没有教师反馈</EmptyTitle>
                            <EmptyDescription>此提交还没有教师反馈。</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                )}
            </section>
        </div>
    );
}

export default async function NotebookTaskPage({ params }: { params: Promise<{ offeringId: string; taskSlug: string }> }) {
    const { offeringId, taskSlug } = await params;
    const { api, workspace } = await requireStudent();
    let detail: StudentTaskDetail;
    try {
        detail = await api.student.task(offeringId, taskSlug);
    } catch (error) {
        if (error instanceof ApiClientError && (error.status === 404 || error.code === "not_found")) notFound();
        return (
            <div className="mx-auto flex w-full flex-col gap-4 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
                <Link className={buttonVariants({ variant: "ghost", className: "min-h-11 w-fit px-2" })} href={`/portal/courses/${offeringId}`}>
                    <ArrowLeft aria-hidden="true" data-icon="inline-start" />
                    返回课程
                </Link>
                <Alert role="alert" variant="destructive">
                    <AlertTitle>实训暂时无法读取</AlertTitle>
                    <AlertDescription>实训资料读取失败，请稍后刷新重试。</AlertDescription>
                </Alert>
            </div>
        );
    }

    if (!detail.isOpen) return <TaskClosed task={detail.task} offeringId={offeringId} timezone={detail.timezone} />;

    const readOnly = detail.readOnly !== false;
    const dueAt = formatDate(detail.task.dueAt, detail.timezone);
    return (
        <div className="mx-auto flex w-full flex-col gap-8 px-5 py-8 md:gap-10 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <Link
                className={cn(buttonVariants({ variant: "ghost", className: "min-h-11 w-fit px-2" }))}
                href={`/portal/courses/${offeringId}`}>
                <ArrowLeft aria-hidden="true" data-icon="inline-start" />
                返回课程
            </Link>
            <header className="flex flex-col gap-3 border-b pb-6">
                <p className="text-sm text-muted-foreground">
                    {detail.courseTitle} · {detail.className}
                </p>
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex flex-col gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{detail.task.title}</h1>
                            <Badge variant={detail.task.required ? "outline" : "secondary"}>
                                {detail.task.required ? "必修" : "选修"}
                            </Badge>
                        </div>
                        <p className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Clock3 aria-hidden="true" />
                            {dueAt ? `截止：${dueAt}` : "按课程进度完成"}
                        </p>
                    </div>
                    <Badge variant={detail.executionAvailable ? "secondary" : "outline"}>
                        {readOnly ? "只读" : detail.executionAvailable ? "在线运行可用" : "在线运行暂不可用"}
                    </Badge>
                </div>
            </header>

            <p className="rounded-lg border p-3 text-sm text-muted-foreground md:hidden">
                Notebook 编辑、保存和运行请使用电脑继续。
            </p>

            {detail.workspace ? (
                <div className="hidden md:block">
                    <NotebookEditor
                        key={`${workspace?.id ?? "legacy"}:${offeringId}:${detail.task.id}`}
                        readOnly={readOnly}
                        offeringId={offeringId}
                        taskId={detail.task.id}
                        taskSlug={detail.task.slug}
                        initialDocument={detail.workspace.document}
                        initialRevision={detail.workspace.revision}
                        executionAvailable={detail.executionAvailable}
                        hasPendingSubmission={detail.hasPendingSubmission}
                        instructionsContent={
                            detail.task.instructionsMarkdown ? (
                                <MarkdownContent source={detail.task.instructionsMarkdown} />
                            ) : (
                                <p className="text-sm text-muted-foreground">教师尚未添加实训说明。</p>
                            )
                        }
                        taskActivityContent={<TaskActivity detail={detail} />}
                    />
                </div>
            ) : (
                <ToastAlert>
                    <AlertDescription>实训内容暂时无法读取，请稍后刷新重试。</AlertDescription>
                </ToastAlert>
            )}
        </div>
    );
}
