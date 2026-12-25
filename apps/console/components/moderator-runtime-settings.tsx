"use client";

import { useActionState, useId, useState } from "react";
import { Pencil, Save } from "lucide-react";

import type { AdminRuntime, AdminSettings } from "@zentrix/package-api_client/types";
import { Button } from "@zentrix/package-ui/components/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@zentrix/package-ui/components/card";
import { CellContainer } from "@zentrix/package-ui/components/nteract/cell/CellContainer";
import { CodeCell } from "@zentrix/package-ui/components/nteract/cell/CodeCell";
import { CodeMirrorEditor } from "@zentrix/package-ui/components/nteract/editor/codemirror-editor";
import { DialogClose, DialogFooter } from "@zentrix/package-ui/components/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@zentrix/package-ui/components/empty";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@zentrix/package-ui/components/field";
import { Input } from "@zentrix/package-ui/components/input";
import { Spinner } from "@zentrix/package-ui/components/spinner";
import { Textarea } from "@zentrix/package-ui/components/textarea";
import { updateRuntimeSettingAction } from "@/app/actions/runtime";
import { StatusNotice } from "@/components/form-status";
import { ModeratorItemDialog } from "@/components/moderator-item-dialog";
import { formatDateTime, stringify } from "@/lib/format";

type RuntimeSetting = AdminRuntime["settings"][number] | AdminSettings["settings"][number];
const CONCURRENT_JOB_LIMIT = "execution.concurrent_job_limit";

function limitValue(value: unknown): number | null {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const limit = (value as { value?: unknown }).value;
    return typeof limit === "number" && Number.isInteger(limit) && limit >= 1 && limit <= 8 ? limit : null;
}

function parseSettingValue(key: string, currentValue: unknown, input: string): { json: string; error: string | null } {
    if (key === CONCURRENT_JOB_LIMIT) {
        const limit = Number(input);
        if (!input.trim() || !Number.isInteger(limit) || limit < 1 || limit > 8) {
            return { json: "", error: "请输入 1–8 之间的整数。" };
        }
        const current = currentValue && typeof currentValue === "object" && !Array.isArray(currentValue) ? currentValue : {};
        return { json: JSON.stringify({ ...current, value: limit }), error: null };
    }
    try {
        const value: unknown = JSON.parse(input);
        return value === null
            ? { json: "", error: "配置值不能为空，请输入有效的 JSON 值。" }
            : { json: JSON.stringify(value), error: null };
    } catch {
        return { json: "", error: "JSON 格式有误，请检查引号、逗号和括号。" };
    }
}

function RuntimeSettingForm({ setting }: { setting: RuntimeSetting }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(updateRuntimeSettingAction, {});
    const key = setting.key;
    const isLimit = key === CONCURRENT_JOB_LIMIT;
    const [input, setInput] = useState(() =>
        key === CONCURRENT_JOB_LIMIT ? String(limitValue(setting.value) ?? "") : stringify(setting.value, "{}")
    );
    const [reason, setReason] = useState("");
    const [valueTouched, setValueTouched] = useState(false);
    const { json, error } = parseSettingValue(key, setting.value, input);
    const showError = valueTouched && Boolean(error);
    const valueId = `${fieldId}-value`;
    const helpId = `${fieldId}-help`;
    const errorId = `${fieldId}-error`;

    return (
        <form action={action}>
            <input name="settingKey" type="hidden" value={key} />
            <input name="settingValue" type="hidden" value={json} />
            <FieldGroup>
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-setting`}>配置项</FieldLabel>
                    <Input className="min-h-11 font-mono" id={`${fieldId}-setting`} readOnly value={key} />
                    {setting.description ? <FieldDescription>{setting.description}</FieldDescription> : null}
                </Field>
                <Field data-invalid={showError || undefined}>
                    <FieldLabel htmlFor={valueId}>{isLimit ? "并发任务上限" : "配置值（JSON）"}</FieldLabel>
                    {isLimit ? (
                        <Input
                            aria-describedby={showError ? `${helpId} ${errorId}` : helpId}
                            aria-invalid={showError || undefined}
                            className="min-h-11 tabular-nums"
                            id={valueId}
                            inputMode="numeric"
                            max={8}
                            min={1}
                            name="valueDraft"
                            onBlur={() => setValueTouched(true)}
                            onChange={(event) => setInput(event.target.value)}
                            required
                            step={1}
                            type="number"
                            value={input}
                        />
                    ) : (
                        <>
                            <CodeCell
                                aria-describedby={showError ? `${helpId} ${errorId}` : helpId}
                                aria-label="配置值 JSON"
                                cellType="code"
                                id={valueId}
                                language="json"
                                onBlur={() => setValueTouched(true)}
                                onValueChange={(value) => setInput(value.slice(0, 32768))}
                                readOnly={pending}
                                value={input}
                            />
                            <input name="valueDraft" type="hidden" value={input} />
                        </>
                    )}
                    <FieldDescription id={helpId}>
                        {isLimit
                            ? "允许设置为 1–8 个任务；Notebook 运行和自动测试共用此上限。"
                            : "保留所需字段与数据类型，输入完整的 JSON 配置。"}
                    </FieldDescription>
                    {showError ? <FieldError id={errorId}>{error}</FieldError> : null}
                </Field>
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-reason`}>操作原因</FieldLabel>
                    <Textarea
                        className="field-sizing-fixed min-h-20 resize-y"
                        id={`${fieldId}-reason`}
                        maxLength={2000}
                        name="reason"
                        onChange={(event) => setReason(event.target.value)}
                        placeholder={`说明修改「${setting.key}」的原因`}
                        required
                        rows={3}
                        value={reason}
                    />
                </Field>
                <StatusNotice status={state.status} />
            </FieldGroup>
            <DialogFooter className="mt-6 sm:-mx-6 sm:-mb-6 sm:px-6">
                <DialogClose render={<Button disabled={pending} type="button" variant="outline" />}>取消</DialogClose>
                <Button disabled={pending || Boolean(error) || !key.trim() || !reason.trim()} type="submit">
                    {pending ? (
                        <Spinner aria-hidden="true" data-icon="inline-start" />
                    ) : (
                        <Save aria-hidden="true" data-icon="inline-start" />
                    )}
                    {pending ? "正在保存…" : "保存配置"}
                </Button>
            </DialogFooter>
        </form>
    );
}

export function RuntimeSettingsPanel({ settings }: { settings: RuntimeSetting[] }) {
    return (
        <div className="flex flex-col gap-4">
            {settings.length ? (
                <ul className="grid min-w-0 gap-4 xl:grid-cols-2">
                    {settings.map((setting) => {
                        const isLimit = setting.key === CONCURRENT_JOB_LIMIT;
                        const title = isLimit ? "并发任务上限" : setting.key;
                        const description = isLimit
                            ? "控制同时运行的 Notebook 和自动测试任务总数。"
                            : setting.description || "平台当前生效的运行参数。";
                        return (
                            <li className="min-w-0" key={setting.key}>
                                <Card className="h-full">
                                    <CardHeader className="grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2">
                                        <CardTitle className="min-w-0 wrap-anywhere">
                                            <h3>{title}</h3>
                                        </CardTitle>
                                        <CardDescription className="min-w-0 wrap-anywhere">{description}</CardDescription>
                                        <CardAction>
                                            <ModeratorItemDialog
                                                closeOnSave
                                                contentClassName="sm:max-w-lg"
                                                description={description}
                                                title={`编辑${title}`}
                                                trigger={
                                                    <>
                                                        <Pencil aria-hidden="true" data-icon="inline-start" />
                                                        编辑
                                                    </>
                                                }
                                                triggerVariant="button">
                                                <RuntimeSettingForm setting={setting} />
                                            </ModeratorItemDialog>
                                        </CardAction>
                                    </CardHeader>
                                    <CardContent className="min-w-0 flex-1">
                                        {isLimit ? (
                                            <dl className="flex flex-col gap-1">
                                                <dt className="text-xs text-muted-foreground">当前上限</dt>
                                                <dd className="flex items-baseline gap-2">
                                                    <span className="text-3xl font-semibold tabular-nums">
                                                        {limitValue(setting.value) ?? "—"}
                                                    </span>
                                                    <span className="text-sm text-muted-foreground">个任务</span>
                                                </dd>
                                            </dl>
                                        ) : (
                                            <CellContainer cellType="output" id={`runtime-setting-${setting.key}`}>
                                                <CodeMirrorEditor
                                                    className="max-h-48 min-h-0 overflow-y-auto"
                                                    language="json"
                                                    readOnly
                                                    value={stringify(setting.value, "null")}
                                                />
                                            </CellContainer>
                                        )}
                                    </CardContent>
                                    <CardFooter>
                                        <p className="text-xs text-muted-foreground">
                                            {"updatedBy" in setting && setting.updatedBy
                                                ? `操作者 ${setting.updatedBy.slice(0, 8)}… · `
                                                : ""}
                                            更新于 {formatDateTime(setting.updatedAt) ?? "—"}
                                        </p>
                                    </CardFooter>
                                </Card>
                            </li>
                        );
                    })}
                </ul>
            ) : (
                <Empty className="min-h-36 rounded-xl border border-dashed">
                    <EmptyHeader>
                        <EmptyTitle>尚无运行配置</EmptyTitle>
                        <EmptyDescription>当前没有可修改的运行配置。</EmptyDescription>
                    </EmptyHeader>
                </Empty>
            )}
        </div>
    );
}
