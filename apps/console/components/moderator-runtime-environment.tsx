import Link from "next/link";
import { ArrowLeft, Boxes } from "lucide-react";

import type { AdminRuntime } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { CellContainer } from "@zentrix/package-nteract/components/cell/CellContainer";
import { CodeMirrorEditor } from "@zentrix/package-nteract/components/editor/codemirror-editor";
import { EnvironmentStatusForm } from "@/components/runtime-forms";
import { environmentStatusLabel, formatDateTime, formatStoredJson } from "@/lib/format";

export function ModeratorRuntimeEnvironment({ environment }: { environment: AdminRuntime["environments"][number] }) {
    const status = environmentStatusLabel(environment.status);

    return (
        <div className="flex w-full flex-col gap-8 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            <Link
                className="flex w-fit items-center gap-1 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                href="/portal/runtime">
                <ArrowLeft aria-hidden="true" className="size-4" />
                返回运行管理
            </Link>

            <header className="flex flex-col gap-2">
                <p className="flex items-center gap-2 text-sm font-medium text-primary">
                    <Boxes aria-hidden="true" />
                    环境详情
                </p>
                <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{environment.displayName}</h1>
                    <Badge variant={status.tone}>{status.label}</Badge>
                </div>
                <p className="font-mono text-sm text-muted-foreground">{environment.environmentKey}</p>
            </header>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.8fr)]">
                <section aria-labelledby="environment-summary-title" className="rounded-xl border p-5">
                    <h2 className="text-lg font-semibold" id="environment-summary-title">
                        环境摘要
                    </h2>
                    <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                        <div className="flex flex-col gap-0.5">
                            <dt className="text-muted-foreground">类别</dt>
                            <dd className="font-mono text-xs">{environment.category}</dd>
                        </div>
                        <div className="flex flex-col gap-0.5">
                            <dt className="text-muted-foreground">Python 版本</dt>
                            <dd className="font-mono text-xs">{environment.pythonVersion || "—"}</dd>
                        </div>
                        <div className="flex flex-col gap-0.5 sm:col-span-2">
                            <dt className="text-muted-foreground">镜像摘要</dt>
                            <dd className="font-mono text-xs break-all">{environment.imageDigest || "—"}</dd>
                        </div>
                        <div className="flex flex-col gap-0.5">
                            <dt className="text-muted-foreground">登记时间</dt>
                            <dd>{formatDateTime(environment.createdAt) ?? "—"}</dd>
                        </div>
                        <div className="flex flex-col gap-0.5">
                            <dt className="text-muted-foreground">停用时间</dt>
                            <dd>{formatDateTime(environment.retiredAt) ?? "—"}</dd>
                        </div>
                    </dl>
                </section>

                <section aria-labelledby="environment-status-title" className="flex flex-col gap-4 rounded-xl border p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-col gap-1">
                            <h2 className="text-lg font-semibold" id="environment-status-title">
                                环境状态
                            </h2>
                            <p className="text-sm text-muted-foreground">只有 active 环境才会被执行闸门接受。</p>
                        </div>
                        <Badge variant={status.tone}>{status.label}</Badge>
                    </div>
                    <EnvironmentStatusForm
                        displayName={environment.displayName}
                        environmentKey={environment.environmentKey}
                        status={environment.status}
                    />
                </section>
            </div>

            <section aria-labelledby="environment-dependencies-title" className="flex flex-col gap-3">
                <h2 className="text-lg font-semibold" id="environment-dependencies-title">
                    锁定依赖
                </h2>
                <CellContainer cellType="output" id={`runtime-lock-${environment.environmentKey}`}>
                    <CodeMirrorEditor
                        className="min-h-0"
                        language="json"
                        readOnly
                        value={formatStoredJson(environment.dependencyLock)}
                    />
                </CellContainer>
            </section>
        </div>
    );
}
