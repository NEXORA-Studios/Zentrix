import Link from "@/components/teacher-link";
import { ArrowRight, ClipboardCheck, Clock3 } from "lucide-react";

import type { TeacherGradingList } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { buttonVariants } from "@zentrix/package-shadcn_ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-shadcn_ui/components/empty";
import { cn } from "@zentrix/package-shadcn_ui/lib/utils";
import { decisionLabel, formatDateTime, testStatusLabel } from "@/lib/format";

type Submission = TeacherGradingList["submissions"][number];

function SubmissionRow({ item }: { item: Submission }) {
    const decision = decisionLabel(item.decision);
    const test = testStatusLabel(item.testStatus);

    return (
        <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-medium">{item.taskTitle}</h3>
                    <Badge variant={decision.tone}>{decision.label}</Badge>
                    <Badge variant={test.tone}>{test.label}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                    {item.studentName} · {item.offeringName}
                </p>
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock3 aria-hidden="true" className="size-3.5" />
                    <time dateTime={item.createdAt}>{formatDateTime(item.createdAt, item.timezone) ?? "—"}</time>
                </p>
            </div>
            <Link
                aria-label={`批改提交：${item.taskTitle}`}
                className={cn(buttonVariants({ variant: "outline", className: "min-h-11 shrink-0" }))}
                href={`/portal/grading/${item.submissionId}`}>
                打开提交
                <ArrowRight aria-hidden="true" data-icon="inline-end" />
            </Link>
        </li>
    );
}

export function TeacherGrading({ submissions }: { submissions: Submission[] }) {
    const pending = submissions.filter((item) => !item.decision);
    const reviewed = submissions.filter((item) => item.decision);
    const passed = reviewed.filter((item) => item.decision === "passed").length;

    return (
        <div className="flex w-full flex-col gap-8 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <header className="flex flex-col gap-2">
                <p className="flex items-center gap-2 text-sm font-medium text-primary">
                    <ClipboardCheck aria-hidden="true" />
                    批改与反馈
                </p>
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">待批改</h1>
                <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                    查看本班提交与自动测试结果，给出最终评分与反馈。
                </p>
            </header>

            {submissions.length ? (
                <section aria-label="批改统计" className="grid grid-cols-3 divide-x rounded-xl border bg-card sm:max-w-lg">
                    <div className="flex flex-col gap-0.5 px-4 py-3 sm:px-5">
                        <span className="text-xl font-semibold tabular-nums">{pending.length}</span>
                        <span className="text-xs text-muted-foreground">待审核</span>
                    </div>
                    <div className="flex flex-col gap-0.5 px-4 py-3 sm:px-5">
                        <span className="text-xl font-semibold tabular-nums">{passed}</span>
                        <span className="text-xs text-muted-foreground">已通过</span>
                    </div>
                    <div className="flex flex-col gap-0.5 px-4 py-3 sm:px-5">
                        <span className="text-xl font-semibold tabular-nums">{reviewed.length - passed}</span>
                        <span className="text-xs text-muted-foreground">需修改</span>
                    </div>
                </section>
            ) : null}

            <section aria-labelledby="pending-title" className="min-w-0">
                <div className="mb-4 flex flex-col gap-1">
                    <h2 className="text-lg font-semibold" id="pending-title">
                        待审核提交
                    </h2>
                    <p className="text-sm text-muted-foreground">自动测试已完成，等待最终评分。</p>
                </div>
                {pending.length ? (
                    <ul className="flex flex-col divide-y divide-border border-y">
                        {pending.map((item) => (
                            <SubmissionRow item={item} key={item.submissionId} />
                        ))}
                    </ul>
                ) : (
                    <Empty className="min-h-64 rounded-xl border border-dashed">
                        <EmptyHeader>
                            <EmptyTitle>没有待处理的提交</EmptyTitle>
                            <EmptyDescription>学员提交完成自动测试后，会出现在这里。</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                )}
            </section>

            {reviewed.length ? (
                <section aria-labelledby="reviewed-title" className="min-w-0 border-t pt-7">
                    <div className="mb-4 flex flex-col gap-1">
                        <h2 className="text-lg font-semibold" id="reviewed-title">
                            已处理提交
                        </h2>
                        <p className="text-sm text-muted-foreground">可以重新打开查看快照，或修改评分（需填写原因）。</p>
                    </div>
                    <ul className="flex flex-col divide-y divide-border border-y">
                        {reviewed.map((item) => (
                            <SubmissionRow item={item} key={item.submissionId} />
                        ))}
                    </ul>
                </section>
            ) : null}
        </div>
    );
}
