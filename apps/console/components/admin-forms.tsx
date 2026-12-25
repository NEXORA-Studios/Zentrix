"use client";

import { useActionState, useId, useMemo, useRef, useState } from "react";
import {
    AlertTriangle,
    Download,
    FileSpreadsheet,
    KeyRound,
    Plus,
    ShieldOff,
    ShieldCheck,
    Upload,
    UserPlus,
} from "lucide-react";

import type { AdminClassList, AdminUserList } from "@zentrix/package-api_client/types";
import { ToastAlert } from "@zentrix/package-ui/components/toast-alert";
import { AlertDescription } from "@zentrix/package-ui/components/alert";
import { Badge } from "@zentrix/package-ui/components/badge";
import { Button, buttonVariants } from "@zentrix/package-ui/components/button";
import { CellContainer } from "@zentrix/package-ui/components/nteract/cell/CellContainer";
import { CodeMirrorEditor } from "@zentrix/package-ui/components/nteract/editor/codemirror-editor";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@zentrix/package-ui/components/field";
import { Input } from "@zentrix/package-ui/components/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@zentrix/package-ui/components/select";
import { Spinner } from "@zentrix/package-ui/components/spinner";
import {
    createClassAction,
    importAccountCsvAction,
    previewAccountCsvAction,
    resetPasswordAction,
    setAccountStatusAction,
    setMembershipAction,
    setUserRolesAction,
} from "@/app/actions/administration";
import { StatusNotice } from "@/components/form-status";
import type { MutationState } from "@/app/actions/types";
import { roleLabel } from "@/lib/format";

const TIMEZONES = [
    "Asia/Shanghai",
    "Asia/Hong_Kong",
    "Asia/Tokyo",
    "Asia/Singapore",
    "UTC",
    "America/Los_Angeles",
    "Europe/London",
];

export function UserRolesForm({ userId, displayName, roles }: { userId: string; displayName: string; roles: string[] }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(setUserRolesAction, {});
    const options: { value: string; label: string }[] = [
        { value: "student", label: "学员" },
        { value: "teacher", label: "教师" },
        { value: "admin", label: "组织管理员" },
        { value: "console", label: "平台运维" },
    ];

    return (
        <form action={action}>
            <FieldGroup className="gap-3">
                <input name="userId" type="hidden" value={userId} />
                <div className="flex flex-col gap-2">
                    <p className="text-sm font-medium">角色（可同时拥有多个）</p>
                    <div className="flex flex-wrap gap-4">
                        {options.map((option) => (
                            <label className="flex items-center gap-2 text-sm" key={option.value}>
                                <input
                                    defaultChecked={roles.includes(option.value)}
                                    name="roles"
                                    type="checkbox"
                                    value={option.value}
                                />
                                {option.label}
                            </label>
                        ))}
                    </div>
                    <p className="text-xs text-muted-foreground">至少选择一个角色；角色决定能进入哪些端，不改变订阅授权。</p>
                </div>
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-roles-reason`}>操作原因</FieldLabel>
                    <Input
                        className="min-h-11"
                        id={`${fieldId}-roles-reason`}
                        maxLength={2000}
                        name="reason"
                        placeholder={`说明修改 ${displayName} 角色的原因`}
                        required
                    />
                </Field>
                <Button className="min-h-11 w-fit" disabled={pending} type="submit" variant="outline">
                    {pending ? <Spinner aria-hidden="true" data-icon="inline-start" /> : null}
                    {pending ? "正在保存…" : "保存角色"}
                </Button>
                <StatusNotice status={state.status} />
            </FieldGroup>
        </form>
    );
}

/* ------------------------------------------------------- 账号：重置密码 */

export function ResetPasswordForm({ userId, displayName }: { userId: string; displayName: string }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(resetPasswordAction, {});

    return (
        <form action={action}>
            <FieldGroup className="gap-3">
                <input name="userId" type="hidden" value={userId} />
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-reset-reason`}>操作原因</FieldLabel>
                    <Input
                        className="min-h-11"
                        id={`${fieldId}-reset-reason`}
                        maxLength={2000}
                        name="reason"
                        placeholder={`说明为何为 ${displayName} 重置密码`}
                        required
                    />
                </Field>
                <Button className="min-h-11 w-fit" disabled={pending} type="submit" variant="outline">
                    {pending ? (
                        <Spinner aria-hidden="true" data-icon="inline-start" />
                    ) : (
                        <KeyRound aria-hidden="true" data-icon="inline-start" />
                    )}
                    {pending ? "正在重置…" : "重置临时密码"}
                </Button>
                <StatusNotice status={state.status} />
                {state.temporaryPassword ? (
                    <section aria-label="一次性临时密码" className="flex flex-col gap-2 rounded-lg border p-3">
                        <p className="text-sm font-medium">一次性临时密码（仅展示一次）</p>
                        <CellContainer cellType="output" id="temporary-password">
                            <CodeMirrorEditor className="min-h-0" language="plain" readOnly value={state.temporaryPassword} />
                        </CellContainer>
                        <p className="text-sm text-muted-foreground">请立即转交给用户，并要求首次登录后修改密码。</p>
                    </section>
                ) : null}
            </FieldGroup>
        </form>
    );
}

/* --------------------------------------------------------- 账号：停启用 */

export function AccountStatusForm({ userId, status, displayName }: { userId: string; status: string; displayName: string }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(setAccountStatusAction, {});
    const nextStatus = status === "active" ? "disabled" : "active";

    return (
        <form action={action}>
            <FieldGroup className="gap-3">
                <input name="userId" type="hidden" value={userId} />
                <input name="status" type="hidden" value={nextStatus} />
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-status-reason`}>操作原因</FieldLabel>
                    <Input
                        className="min-h-11"
                        id={`${fieldId}-status-reason`}
                        maxLength={2000}
                        name="reason"
                        placeholder={`说明${nextStatus === "active" ? "启用" : "停用"} ${displayName} 的原因`}
                        required
                    />
                </Field>
                <Button
                    className="min-h-11 w-fit"
                    disabled={pending}
                    type="submit"
                    variant={nextStatus === "active" ? "outline" : "destructive"}>
                    {pending ? (
                        <Spinner aria-hidden="true" data-icon="inline-start" />
                    ) : nextStatus === "active" ? (
                        <ShieldCheck aria-hidden="true" data-icon="inline-start" />
                    ) : (
                        <ShieldOff aria-hidden="true" data-icon="inline-start" />
                    )}
                    {pending ? "正在提交…" : nextStatus === "active" ? "启用账号" : "停用账号"}
                </Button>
                <StatusNotice status={state.status} />
            </FieldGroup>
        </form>
    );
}

/* --------------------------------------------------------- 创建班级 */

export function CreateClassForm() {
    const fieldId = useId();
    const [state, action, pending] = useActionState(createClassAction, {});

    return (
        <form action={action}>
            <FieldGroup className="gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-class-name`}>班级名称</FieldLabel>
                        <Input
                            className="min-h-11"
                            id={`${fieldId}-class-name`}
                            maxLength={120}
                            name="name"
                            placeholder="例如：2026 春季 · Python 入门"
                            required
                        />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-class-timezone`}>班级时区</FieldLabel>
                        <Select
                            defaultValue={TIMEZONES[0]}
                            items={TIMEZONES.map((zone) => ({ value: zone, label: zone }))}
                            name="timezone"
                            required>
                            <SelectTrigger className="min-h-11 w-full" id={`${fieldId}-class-timezone`}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    {TIMEZONES.map((zone) => (
                                        <SelectItem key={zone} value={zone}>
                                            {zone}
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </Field>
                </div>
                <StatusNotice status={state.status} />
                <Button className="min-h-11 w-fit" disabled={pending} type="submit">
                    {pending ? (
                        <Spinner aria-hidden="true" data-icon="inline-start" />
                    ) : (
                        <Plus aria-hidden="true" data-icon="inline-start" />
                    )}
                    {pending ? "正在创建…" : "创建班级"}
                </Button>
            </FieldGroup>
        </form>
    );
}

/* --------------------------------------------------------- 成员管理 */

export function MembershipForm({
    classId,
    users,
    classes,
}: {
    classId: string;
    users: AdminUserList;
    classes: AdminClassList["classes"][number];
}) {
    const fieldId = useId();
    const unassignedTeachers = users.teachers.filter((teacher) => !classes.teacherIds.includes(teacher.userId));
    const unassignedStudents = users.students.filter((student) => !classes.studentIds.includes(student.userId));
    const assignedMembers = [
        ...users.teachers
            .filter((teacher) => classes.teacherIds.includes(teacher.userId))
            .map((teacher) => ({ value: `teacher:${teacher.userId}`, label: `${teacher.name}（教师）` })),
        ...users.students
            .filter((student) => classes.studentIds.includes(student.userId))
            .map((student) => ({ value: `student:${student.userId}`, label: `${student.name}（学员）` })),
    ];

    return (
        <div className="flex flex-col gap-7">
            <AssignMemberForm
                assign
                classId={classId}
                fieldId={`${fieldId}-assign`}
                label="分配成员"
                options={[
                    ...unassignedTeachers.map((teacher) => ({
                        value: `teacher:${teacher.userId}`,
                        label: `${teacher.name}（教师）`,
                    })),
                    ...unassignedStudents.map((student) => ({
                        value: `student:${student.userId}`,
                        label: `${student.name}（学员）`,
                    })),
                ]}
                placeholder="选择要加入本班的教师或学员"
            />
            <AssignMemberForm
                assign={false}
                classId={classId}
                fieldId={`${fieldId}-remove`}
                label="移除成员"
                options={assignedMembers}
                placeholder="选择要移出本班的成员"
            />
        </div>
    );
}

function AssignMemberForm({
    classId,
    assign,
    options,
    placeholder,
    label,
    fieldId,
}: {
    classId: string;
    assign: boolean;
    options: { value: string; label: string }[];
    placeholder: string;
    label: string;
    fieldId: string;
}) {
    const [selected, setSelected] = useState("");
    const [state, action, pending] = useActionState(async (previous: MutationState, formData: FormData) => {
        const result = await setMembershipAction(previous, formData);
        if (result.status === "saved") setSelected("");
        return result;
    }, {} as MutationState);
    const [role, userId] = selected.split(":");

    return (
        <form action={action}>
            <FieldGroup className="gap-3">
                <input name="classId" type="hidden" value={classId} />
                <input name="assign" type="hidden" value={assign ? "true" : "false"} />
                <input name="role" type="hidden" value={role ?? ""} />
                <input name="userId" type="hidden" value={userId ?? ""} />
                <p className="text-sm font-medium">{label}</p>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-member`}>成员</FieldLabel>
                        <Select
                            disabled={options.length === 0}
                            items={options}
                            onValueChange={(next) => setSelected(typeof next === "string" ? next : "")}
                            value={selected === "" ? null : selected}>
                            <SelectTrigger className="min-h-11 w-full" id={`${fieldId}-member`}>
                                <SelectValue placeholder={options.length ? placeholder : "暂无可选成员"} />
                            </SelectTrigger>
                            <SelectContent align="start" alignItemWithTrigger={false}>
                                <SelectGroup>
                                    {options.map((option) => (
                                        <SelectItem key={option.value} value={option.value}>
                                            {option.label}
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-reason`}>操作原因</FieldLabel>
                        <Input
                            className="min-h-11"
                            id={`${fieldId}-reason`}
                            maxLength={2000}
                            name="reason"
                            placeholder="用于审计记录"
                            required
                        />
                    </Field>
                </div>
                {selected ? (
                    <p className="text-xs text-muted-foreground">
                        将操作：{roleLabel(role ?? "")} · {userId?.slice(0, 8)}…
                    </p>
                ) : null}
                <Button
                    className="min-h-11 w-fit"
                    disabled={pending || !selected}
                    type="submit"
                    variant={assign ? "default" : "outline"}>
                    {pending ? (
                        <Spinner aria-hidden="true" data-icon="inline-start" />
                    ) : assign ? (
                        <UserPlus aria-hidden="true" data-icon="inline-start" />
                    ) : (
                        <ShieldOff aria-hidden="true" data-icon="inline-start" />
                    )}
                    {pending ? "正在提交…" : assign ? "加入班级" : "移出班级"}
                </Button>
                <StatusNotice status={state.status} />
            </FieldGroup>
        </form>
    );
}

/* --------------------------------------------------------- CSV 导入 */

export function CsvImportForm() {
    const fieldId = useId();
    const fileRef = useRef<HTMLInputElement>(null);
    const [csvText, setCsvText] = useState("");
    const [fileName, setFileName] = useState<string>();
    const [preview, previewAction, previewing] = useActionState(previewAccountCsvAction, {});
    const [importState, importAction, importing] = useActionState(importAccountCsvAction, {});

    const credentialsCsv = useMemo(() => {
        const rows = importState.credentials ?? [];
        if (!rows.length) return "";
        const header = "username,display_name,role,password";
        return [header, ...rows.map((row) => `${row.username},${row.displayName},${row.role},${row.password}`)].join("\n");
    }, [importState.credentials]);

    const rows = importState.rows ?? preview.rows;
    const errorCount = rows?.filter((row) => row.error).length ?? 0;

    function download() {
        if (!credentialsCsv) return;
        const blob = new Blob([`\uFEFF${credentialsCsv}`], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "zentrix-accounts.csv";
        link.click();
        URL.revokeObjectURL(url);
    }

    return (
        <div className="flex max-w-4xl flex-col gap-6">
            <FieldGroup className="gap-4">
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-file`}>CSV 文件</FieldLabel>
                    <div className="flex flex-wrap items-center gap-3">
                        <Input
                            accept=".csv,text/csv"
                            className="peer sr-only h-px w-px"
                            id={`${fieldId}-file`}
                            onChange={async (event) => {
                                const file = event.target.files?.[0];
                                if (!file) return;
                                setFileName(file.name);
                                setCsvText(await file.text());
                            }}
                            ref={fileRef}
                            type="file"
                        />
                        <label
                            className={buttonVariants({
                                variant: "outline",
                                className: "min-h-11 cursor-pointer peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50",
                            })}
                            htmlFor={`${fieldId}-file`}>
                            <Upload aria-hidden="true" data-icon="inline-start" />
                            选择 CSV 文件
                        </label>
                        <span className="text-sm text-muted-foreground">{fileName ?? "尚未选择文件"}</span>
                    </div>
                    <FieldDescription>
                        列：username,display_name,role（student 或 teacher）。每次最多导入 200 个账号。
                    </FieldDescription>
                </Field>
            </FieldGroup>

            <div className="flex flex-wrap items-center gap-3">
                <form action={previewAction}>
                    <input name="csvText" type="hidden" value={csvText} />
                    <Button className="min-h-11" disabled={previewing || !csvText} type="submit" variant="outline">
                        {previewing ? (
                            <Spinner aria-hidden="true" data-icon="inline-start" />
                        ) : (
                            <FileSpreadsheet aria-hidden="true" data-icon="inline-start" />
                        )}
                        {previewing ? "正在校验…" : "预览导入"}
                    </Button>
                </form>
                <form action={importAction}>
                    <input name="csvText" type="hidden" value={csvText} />
                    <Button
                        className="min-h-11"
                        disabled={importing || !csvText || Boolean(preview.rows && errorCount > 0)}
                        type="submit">
                        {importing ? (
                            <Spinner aria-hidden="true" data-icon="inline-start" />
                        ) : (
                            <Plus aria-hidden="true" data-icon="inline-start" />
                        )}
                        {importing ? "正在创建…" : "创建账号"}
                    </Button>
                </form>
            </div>

            {preview.error ? (
                <ToastAlert role="alert" variant="destructive">
                    <AlertTriangle aria-hidden="true" />
                    <AlertDescription>CSV 无法解析，请检查表头与编码（UTF-8）。</AlertDescription>
                </ToastAlert>
            ) : null}

            {rows?.length ? (
                <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-medium">预览结果</p>
                        <Badge variant={errorCount ? "destructive" : "secondary"}>
                            {rows.length} 行 · {errorCount} 个错误
                        </Badge>
                    </div>
                    <div className="overflow-x-auto rounded-lg border">
                        <table className="w-full min-w-[40rem] text-sm">
                            <thead className="bg-muted/50 text-start">
                                <tr>
                                    <th className="px-3 py-2 text-start font-medium">行号</th>
                                    <th className="px-3 py-2 text-start font-medium">用户名</th>
                                    <th className="px-3 py-2 text-start font-medium">姓名</th>
                                    <th className="px-3 py-2 text-start font-medium">角色</th>
                                    <th className="px-3 py-2 text-start font-medium">校验</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map((row) => (
                                    <tr className="border-t" key={`${row.rowNumber}-${row.username}`}>
                                        <td className="px-3 py-2 text-muted-foreground tabular-nums">{row.rowNumber}</td>
                                        <td className="px-3 py-2 font-mono text-xs">{row.username || "—"}</td>
                                        <td className="px-3 py-2">{row.displayName || "—"}</td>
                                        <td className="px-3 py-2">{roleLabel(row.role)}</td>
                                        <td className="px-3 py-2">
                                            {row.error ? (
                                                <span className="text-destructive">{row.error}</span>
                                            ) : (
                                                <Badge variant="secondary">有效</Badge>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : null}

            {importState.error ? (
                <ToastAlert role="alert" variant="destructive">
                    <AlertTriangle aria-hidden="true" />
                    <AlertDescription>
                        {importState.error === "has-errors"
                            ? "存在校验错误的行，请修正后重新预览。"
                            : importState.error === "partial-import"
                              ? "部分账号创建失败，请核对下方凭据列表。"
                              : "导入未完成，请检查 CSV 内容后重试。"}
                    </AlertDescription>
                </ToastAlert>
            ) : null}

            {importState.credentials?.length ? (
                <div className="flex flex-col gap-3 rounded-lg border border-primary/30 bg-primary/[0.04] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-col gap-0.5">
                            <p className="text-sm font-medium">
                                已创建 {importState.imported ?? importState.credentials.length} 个账号
                            </p>
                            <p className="text-xs text-muted-foreground">请立即保存或下载凭据，临时密码不会再次展示。</p>
                        </div>
                        <Button className="min-h-11" onClick={download} type="button" variant="outline">
                            <Download aria-hidden="true" data-icon="inline-start" />
                            下载凭据 CSV
                        </Button>
                    </div>
                    <CellContainer cellType="output" id="credentials-csv">
                        <CodeMirrorEditor className="min-h-0" language="plain" readOnly value={credentialsCsv} />
                    </CellContainer>
                </div>
            ) : null}
        </div>
    );
}
