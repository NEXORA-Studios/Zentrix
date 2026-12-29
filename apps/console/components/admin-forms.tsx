"use client";

import { useActionState, useId, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
    AlertTriangle,
    Check,
    Copy,
    Download,
    KeyRound,
    Plus,
    ShieldOff,
    ShieldCheck,
    Trash2,
    Upload,
    UserPlus,
} from "lucide-react";

import Link from "next/link";
import type { CreationTeacher } from "@/lib/class-creation";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { Alert, AlertDescription } from "@zentrix/package-shadcn_ui/components/alert";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { CellContainer } from "@zentrix/package-nteract/components/cell/CellContainer";
import { CodeMirrorEditor } from "@zentrix/package-nteract/components/editor/codemirror-editor";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@zentrix/package-shadcn_ui/components/field";
import { Input } from "@zentrix/package-shadcn_ui/components/input";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@zentrix/package-shadcn_ui/components/select";
import { Spinner } from "@zentrix/package-shadcn_ui/components/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@zentrix/package-shadcn_ui/components/table";
import {
    createClassAction,
    importAccountCsvAction,
    previewAccountCsvAction,
    resetPasswordAction,
    setAccountStatusAction,
    setUserRolesAction,
    type ImportState,
} from "@/app/actions/administration";
import { StatusNotice } from "@/components/form-status";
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

export function CreateClassForm({ teachers }: { teachers?: CreationTeacher[] }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(createClassAction, {});
    const [name, setName] = useState("");
    const [timezone, setTimezone] = useState(TIMEZONES[0]);
    const [teacherId, setTeacherId] = useState<string | null>(null);
    const [workspace, setWorkspace] = useState<string | null>(null);
    const teacher = teachers?.find((item) => item.userId === teacherId);
    const options = [
        { value: "personal", label: "教师个人工作空间" },
        ...(teacher?.organizations ?? []).map((org) => ({ value: org.id, label: `组织 · ${org.name}（${org.id.slice(-8)}）` })),
    ];
    const selected = options.find((item) => item.value === workspace);
    if (state.classId) {
        return (
            <form className="flex flex-col gap-3">
                <StatusNotice status="saved" />
                <p className="break-all">
                    已创建「{state.name}」，由 {teacher?.name} 任教，固定归属：{selected?.label}。
                </p>
                <Link className="underline underline-offset-4" href={`/portal/classes/${state.classId}`}>
                    管理新班级
                </Link>
            </form>
        );
    }
    if (!teachers?.length) {
        return (
            <p role="status">
                {teachers
                    ? "暂无启用的教师，请先在用户管理中启用教师账号。"
                    : "建班选项暂不可用，请刷新或联系管理员检查服务版本。"}
            </p>
        );
    }
    const teacherItems = teachers.map((item) => ({ value: item.userId, label: item.name }));
    return (
        <form action={action}>
            <FieldGroup className="gap-4">
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-teacher`}>授课教师</FieldLabel>
                    <Select
                        items={teacherItems}
                        name="teacherId"
                        required
                        disabled={pending}
                        value={teacherId}
                        onValueChange={(value) => {
                            setTeacherId(value);
                            setWorkspace(null);
                        }}>
                        <SelectTrigger className="min-h-11 w-full" id={`${fieldId}-teacher`}>
                            <SelectValue placeholder="选择已启用的教师" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                {teacherItems.map((item) => (
                                    <SelectItem key={item.value} value={item.value}>
                                        {item.label}
                                    </SelectItem>
                                ))}
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                </Field>
                <Field data-disabled={!teacher || pending}>
                    <FieldLabel htmlFor={`${fieldId}-workspace`}>固定归属</FieldLabel>
                    <Select
                        items={options}
                        name="workspace"
                        required
                        disabled={!teacher || pending}
                        value={workspace}
                        onValueChange={setWorkspace}>
                        <SelectTrigger className="min-h-11 w-full" id={`${fieldId}-workspace`}>
                            <SelectValue placeholder={teacher ? "选择个人或所属组织" : "请先选择教师"} />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                {options.map((item) => (
                                    <SelectItem key={item.value} value={item.value}>
                                        {item.label}
                                    </SelectItem>
                                ))}
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                    <FieldDescription>
                        {teacher && !teacher.organizations.length && "该教师暂无所属组织。"}
                        {workspace === "personal"
                            ? "学员占用教师个人订阅席位。"
                            : workspace
                              ? "学员使用班级 Key 激活后将加入该组织，按账号计席。"
                              : null}
                        建班时会核验所选工作空间的授权。
                    </FieldDescription>
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-class-name`}>班级名称</FieldLabel>
                        <Input
                            className="min-h-11"
                            id={`${fieldId}-class-name`}
                            maxLength={120}
                            name="name"
                            value={name}
                            disabled={pending}
                            onChange={(event) => setName(event.target.value)}
                            placeholder="例如：2026 春季 · Python 入门"
                            required
                        />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-class-timezone`}>班级时区</FieldLabel>
                        <Select
                            value={timezone}
                            disabled={pending}
                            onValueChange={(value) => {
                                if (value) setTimezone(value);
                            }}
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
                {state.error && !pending && (
                    <Alert role="alert" variant="destructive">
                        <AlertDescription>{state.error}</AlertDescription>
                    </Alert>
                )}
                <Button className="min-h-11 w-fit" disabled={pending || !teacher || !selected || !name.trim()} type="submit">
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

/* --------------------------------------------------------- 批量添加用户 */

const ACCOUNT_ROLE_ITEMS = [
    { value: "student", label: "学员" },
    { value: "teacher", label: "教师" },
    { value: "admin", label: "组织管理员" },
];

const ACCOUNT_MODE_ITEMS = [
    { value: "unified", label: "统一账户" },
    { value: "open", label: "开放账户" },
];

type AccountDraftMode = "unified" | "open";
type AccountDraftRole = "student" | "teacher" | "admin";

type OrganizationOption = { id: string; name: string };

type DraftUserRow = {
    id: string;
    mode: AccountDraftMode;
    username: string;
    displayName: string;
    email: string;
    role: AccountDraftRole;
    organizationId: string;
    error: string | null;
};

function draftRow(id: string): DraftUserRow {
    return {
        id,
        mode: "unified",
        username: "",
        displayName: "",
        email: "",
        role: "student",
        organizationId: "",
        error: null,
    };
}

function hasDraftContent(row: DraftUserRow) {
    return row.username.trim() !== "" || row.displayName.trim() !== "" || row.email.trim() !== "";
}

function draftRowError(row: DraftUserRow) {
    if (!hasDraftContent(row)) return null;
    if (row.error) return row.error;
    if (row.mode === "open") {
        const email = row.email.trim().toLowerCase();
        if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.endsWith("@app.zentrix")) return "email";
    }
    if (row.mode === "unified" && row.email.trim()) return "email";
    if (row.role === "admin" && !row.organizationId) return "organization";
    return null;
}

function normalizeDraftMode(mode: string): AccountDraftMode {
    return mode === "open" ? "open" : "unified";
}

function normalizeDraftRole(role: string): AccountDraftRole {
    return role === "teacher" || role === "admin" ? role : "student";
}

function csvCell(value: string) {
    return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

function rowsToCsv(rows: DraftUserRow[]) {
    return [
        "username,display_name,role,organization_id,account_mode,email",
        ...rows.map((row) =>
            [
                row.username.trim(),
                row.displayName.trim(),
                row.role,
                row.organizationId,
                row.mode,
                row.mode === "open" ? row.email.trim().toLowerCase() : "",
            ]
                .map(csvCell)
                .join(",")
        ),
    ].join("\n");
}

function rowErrorLabel(error: string) {
    switch (error) {
        case "username":
            return "用户名需为 3–40 位小写字母、数字、点、下划线或连字符";
        case "displayName":
            return "姓名需为 1–80 个字符";
        case "role":
            return "角色只能选择学员、教师或组织管理员";
        case "organization":
            return "组织不存在或未选择（组织管理员必填）";
        case "mode":
            return "账号模式只能是统一账户或开放账户";
        case "email":
            return "开放账户需填写有效邮箱";
        case "duplicate":
            return "用户名在表格中重复";
        case "duplicateEmail":
            return "邮箱在表格中重复";
        case "exists":
            return "用户名已存在";
        case "emailExists":
            return "邮箱已存在";
        case "create":
            return "创建失败，请重试";
        default:
            return error;
    }
}

export function NewUsersTable({ organizations }: { organizations: OrganizationOption[] }) {
    const fileRef = useRef<HTMLInputElement>(null);
    const nextIdRef = useRef(2);
    const [rows, setRows] = useState<DraftUserRow[]>([draftRow("row-1")]);
    const [fileName, setFileName] = useState("");
    const [parseError, setParseError] = useState<string | null>(null);
    const [importState, setImportState] = useState<ImportState>({});
    const [previewing, setPreviewing] = useState(false);
    const [importing, setImporting] = useState(false);
    const [copiedUsername, setCopiedUsername] = useState<string | null>(null);

    const busy = previewing || importing;
    const filledRows = rows.filter(hasDraftContent);
    const errorCount = filledRows.filter((row) => Boolean(draftRowError(row))).length;
    const organizationItems = [
        { value: "none", label: "不加入组织" },
        ...organizations.map((organization) => ({ value: organization.id, label: organization.name })),
    ];
    const credentialsCsv = useMemo(() => {
        const credentials = importState.credentials ?? [];
        if (!credentials.length) return "";
        const header = "username,display_name,role,organization_id,account_mode,email,password";
        return [
            header,
            ...credentials.map(
                (row) =>
                    `${row.username},${row.displayName},${row.role},${row.organizationId ?? ""},${row.mode},${row.email ?? ""},${row.password}`
            ),
        ].join("\n");
    }, [importState.credentials]);

    function newId() {
        return `row-${nextIdRef.current++}`;
    }

    function updateRow(
        id: string,
        patch: Partial<Pick<DraftUserRow, "mode" | "username" | "displayName" | "email" | "role" | "organizationId">>
    ) {
        setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch, error: null } : row)));
        setImportState((current) => (current.error ? { ...current, error: undefined } : current));
    }

    function addRow() {
        setRows((current) => [...current, draftRow(newId())]);
    }

    function removeRow(id: string) {
        setRows((current) => {
            const remaining = current.filter((row) => row.id !== id);
            return remaining.length ? remaining : [draftRow(newId())];
        });
    }

    function downloadCredentials() {
        if (!credentialsCsv) return;
        const blob = new Blob([`\uFEFF${credentialsCsv}`], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "zentrix-accounts.csv";
        link.click();
        URL.revokeObjectURL(url);
    }

    async function copyPassword(username: string, password: string) {
        try {
            await navigator.clipboard.writeText(password);
            setCopiedUsername(username);
            window.setTimeout(() => {
                setCopiedUsername((current) => (current === username ? null : current));
            }, 1500);
        } catch {
            // 浏览器拒绝剪贴板权限时保留按钮，用户可以手动选中密码。
        }
    }

    function applyServerRows(targetIds: string[], serverRows: ImportState["rows"]) {
        if (!serverRows) return;
        setRows((current) =>
            current.map((row) => {
                const index = targetIds.indexOf(row.id);
                if (index < 0) return row;
                const serverRow = serverRows[index];
                if (!serverRow) return row;
                return {
                    ...row,
                    mode: normalizeDraftMode(serverRow.mode),
                    username: serverRow.username,
                    displayName: serverRow.displayName,
                    email: serverRow.email ?? "",
                    role: normalizeDraftRole(serverRow.role),
                    organizationId: serverRow.organizationId ?? "",
                    error: serverRow.error,
                };
            })
        );
    }

    async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file || busy) return;
        setPreviewing(true);
        setParseError(null);
        try {
            const text = await file.text();
            const formData = new FormData();
            formData.set("csvText", text);
            const result = await previewAccountCsvAction({}, formData);
            if (result.error) {
                setParseError("invalid-csv");
                return;
            }
            const loaded = (result.rows ?? []).map((row) => ({
                id: newId(),
                mode: normalizeDraftMode(row.mode),
                username: row.username,
                displayName: row.displayName,
                email: row.email ?? "",
                role: normalizeDraftRole(row.role),
                organizationId: row.organizationId ?? "",
                error: row.error,
            }));
            setRows(loaded.length ? loaded : [draftRow(newId())]);
            setFileName(file.name);
            setImportState({});
        } catch {
            setParseError("invalid-csv");
        } finally {
            setPreviewing(false);
        }
    }

    async function commitRows() {
        if (busy || !filledRows.length || errorCount > 0) return;
        const targetIds = filledRows.map((row) => row.id);
        const formData = new FormData();
        formData.set("csvText", rowsToCsv(filledRows));
        setImporting(true);
        setParseError(null);
        try {
            const result = await importAccountCsvAction({}, formData);
            setImportState(result);
            if (result.error === "invalid-csv") {
                setParseError("invalid-csv");
                return;
            }
            if (result.error === "has-errors") {
                applyServerRows(targetIds, result.rows);
                return;
            }
            if (result.error === "partial-import") {
                const importedCount = result.imported ?? result.credentials?.length ?? 0;
                const importedIds = new Set(targetIds.slice(0, importedCount));
                setRows((current) => {
                    const remaining = current
                        .filter((row) => !importedIds.has(row.id))
                        .map((row) => {
                            const index = targetIds.indexOf(row.id);
                            const serverRow = index >= 0 ? result.rows?.[index] : undefined;
                            return serverRow
                                ? {
                                      ...row,
                                      mode: normalizeDraftMode(serverRow.mode),
                                      email: serverRow.email ?? row.email,
                                      role: normalizeDraftRole(serverRow.role),
                                      organizationId: serverRow.organizationId ?? row.organizationId,
                                      error: serverRow.error,
                                  }
                                : row;
                        });
                    return remaining.length ? remaining : [draftRow(newId())];
                });
                return;
            }
            setRows([draftRow(newId())]);
            setFileName("");
        } catch {
            setImportState({ error: "invalid-csv" });
            setParseError("failed");
        } finally {
            setImporting(false);
        }
    }

    return (
        <section aria-labelledby="new-users-title" className="flex min-w-0 flex-col gap-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                    <h2 className="text-lg font-semibold" id="new-users-title">
                        添加新用户
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        在表格中逐行填写账号模式、用户名、邮箱（开放账户）、姓名、角色与组织（可选），或导入 CSV 后继续编辑，再点击右上角「创建用户」。
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <input accept=".csv,text/csv" className="sr-only" onChange={handleFileChange} ref={fileRef} type="file" />
                    <Button
                        size="lg"
                        disabled={busy}
                        onClick={() => fileRef.current?.click()}
                        type="button"
                        variant="outline">
                        {previewing ? (
                            <Spinner aria-hidden="true" data-icon="inline-start" />
                        ) : (
                            <Upload aria-hidden="true" data-icon="inline-start" />
                        )}
                        {previewing ? "正在读取…" : "导入 CSV"}
                    </Button>
                    <Button
                        size="lg"
                        disabled={busy || !filledRows.length || errorCount > 0}
                        onClick={commitRows}
                        type="button">
                        {importing ? (
                            <Spinner aria-hidden="true" data-icon="inline-start" />
                        ) : (
                            <UserPlus aria-hidden="true" data-icon="inline-start" />
                        )}
                        {importing ? "正在创建…" : "创建用户"}
                    </Button>
                </div>
            </div>

            <div className="flex min-w-0 flex-col gap-4">
                <div className="rounded-xl border">
                    <Table className="min-w-[84rem]">
                        <TableHeader>
                            <TableRow>
                                <TableHead className="w-[11%]">账号模式</TableHead>
                                <TableHead className="w-[14%]">用户名</TableHead>
                                <TableHead className="w-[18%]">邮箱</TableHead>
                                <TableHead className="w-[13%]">姓名</TableHead>
                                <TableHead className="w-[10%]">角色</TableHead>
                                <TableHead className="w-[17%]">组织</TableHead>
                                <TableHead className="w-[13%]">状态</TableHead>
                                <TableHead className="w-[6%] text-end">操作</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map((row, index) => {
                                const filled = hasDraftContent(row);
                                return (
                                    <TableRow className="align-top" key={row.id}>
                                        <TableCell className="whitespace-normal">
                                            <Select
                                                disabled={busy}
                                                items={ACCOUNT_MODE_ITEMS}
                                                onValueChange={(value) => {
                                                    const mode = normalizeDraftMode(String(value));
                                                    updateRow(
                                                        row.id,
                                                        mode === "unified" ? { mode, email: "" } : { mode }
                                                    );
                                                }}
                                                value={row.mode}>
                                                <SelectTrigger
                                                    aria-label={`第 ${index + 1} 行账号模式`}
                                                    className="min-h-9 w-full">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectGroup>
                                                        {ACCOUNT_MODE_ITEMS.map((item) => (
                                                            <SelectItem key={item.value} value={item.value}>
                                                                {item.label}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectGroup>
                                                </SelectContent>
                                            </Select>
                                        </TableCell>
                                        <TableCell className="whitespace-normal">
                                            <Input
                                                aria-label={`第 ${index + 1} 行用户名`}
                                                autoCapitalize="none"
                                                autoComplete="off"
                                                className="h-9 font-mono"
                                                disabled={busy}
                                                maxLength={40}
                                                onChange={(event) => updateRow(row.id, { username: event.target.value })}
                                                placeholder="lin.xiao"
                                                spellCheck={false}
                                                value={row.username}
                                            />
                                        </TableCell>
                                        <TableCell className="whitespace-normal">
                                            <Input
                                                aria-label={`第 ${index + 1} 行邮箱`}
                                                autoCapitalize="none"
                                                autoComplete="off"
                                                className="h-9"
                                                disabled={busy || row.mode === "unified"}
                                                maxLength={254}
                                                onChange={(event) => updateRow(row.id, { email: event.target.value })}
                                                placeholder={
                                                    row.mode === "open" ? "name@example.com" : "统一账户无需邮箱"
                                                }
                                                spellCheck={false}
                                                type={row.mode === "open" ? "email" : "text"}
                                                value={row.mode === "open" ? row.email : ""}
                                            />
                                        </TableCell>
                                        <TableCell className="whitespace-normal">
                                            <Input
                                                aria-label={`第 ${index + 1} 行姓名`}
                                                className="h-9"
                                                disabled={busy}
                                                maxLength={80}
                                                onChange={(event) => updateRow(row.id, { displayName: event.target.value })}
                                                placeholder="林晓"
                                                value={row.displayName}
                                            />
                                        </TableCell>
                                        <TableCell className="whitespace-normal">
                                            <Select
                                                disabled={busy}
                                                items={ACCOUNT_ROLE_ITEMS}
                                                onValueChange={(value) =>
                                                    updateRow(row.id, { role: normalizeDraftRole(String(value)) })
                                                }
                                                value={row.role}>
                                                <SelectTrigger
                                                    aria-label={`第 ${index + 1} 行角色`}
                                                    className="min-h-9 w-full">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectGroup>
                                                        {ACCOUNT_ROLE_ITEMS.map((item) => (
                                                            <SelectItem key={item.value} value={item.value}>
                                                                {item.label}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectGroup>
                                                </SelectContent>
                                            </Select>
                                        </TableCell>
                                        <TableCell className="whitespace-normal">
                                            <Select
                                                disabled={busy}
                                                items={organizationItems}
                                                onValueChange={(value) =>
                                                    updateRow(row.id, {
                                                        organizationId: value === "none" ? "" : String(value),
                                                    })
                                                }
                                                value={row.organizationId || "none"}>
                                                <SelectTrigger
                                                    aria-label={`第 ${index + 1} 行组织`}
                                                    className="min-h-9 w-full">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectGroup>
                                                        {organizationItems.map((item) => (
                                                            <SelectItem key={item.value} value={item.value}>
                                                                {item.label}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectGroup>
                                                </SelectContent>
                                            </Select>
                                        </TableCell>
                                        <TableCell className="text-xs whitespace-normal">
                                            {draftRowError(row) ? (
                                                <span className="text-destructive">{rowErrorLabel(draftRowError(row)!)}</span>
                                            ) : filled ? (
                                                <Badge variant="secondary">待导入</Badge>
                                            ) : (
                                                <span className="text-muted-foreground">未填写</span>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-end">
                                            <Button
                                                aria-label={`删除第 ${index + 1} 行`}
                                                size="icon-lg"
                                                disabled={busy}
                                                onClick={() => removeRow(row.id)}
                                                type="button"
                                                variant="destructive">
                                                <Trash2 aria-hidden="true" />
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Button size="lg" disabled={busy} onClick={addRow} type="button" variant="outline">
                        <Plus aria-hidden="true" data-icon="inline-start" />
                        添加一行
                    </Button>
                    <p className="text-xs text-muted-foreground">
                        {fileName ? `已从 ${fileName} 载入；` : ""}
                        {filledRows.length} 行待导入
                        {errorCount ? ` · ${errorCount} 个错误` : ""} · 每次最多 200 个账号
                    </p>
                </div>

                {parseError === "failed" ? (
                    <ToastAlert role="alert" variant="destructive">
                        <AlertTriangle aria-hidden="true" />
                        <AlertDescription>导入未完成，请稍后重试。</AlertDescription>
                    </ToastAlert>
                ) : parseError === "invalid-csv" || importState.error === "invalid-csv" ? (
                    <ToastAlert role="alert" variant="destructive">
                        <AlertTriangle aria-hidden="true" />
                        <AlertDescription>CSV 无法解析，请检查表头与编码（UTF-8）。</AlertDescription>
                    </ToastAlert>
                ) : importState.error ? (
                    <ToastAlert role="alert" variant="destructive">
                        <AlertTriangle aria-hidden="true" />
                        <AlertDescription>
                            {importState.error === "has-errors"
                                ? "存在校验错误的行，请修正后重新创建。"
                                : importState.error === "partial-import"
                                  ? "部分账号创建失败，请核对下方凭据列表并处理剩余行。"
                                  : "导入未完成，请检查表格内容后重试。"}
                        </AlertDescription>
                    </ToastAlert>
                ) : null}

                {importState.credentials?.length ? (
                    <section
                        aria-label="导入凭据"
                        className="flex flex-col gap-3 rounded-lg border border-primary/30 bg-primary/[0.04] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-col gap-0.5">
                                <p className="text-sm font-medium">
                                    已创建 {importState.imported ?? importState.credentials.length} 个账号
                                </p>
                                <p className="text-xs text-muted-foreground">请立即保存或下载凭据，临时密码不会再次展示。</p>
                            </div>
                            <Button size="lg" onClick={downloadCredentials} type="button" variant="outline">
                                <Download aria-hidden="true" data-icon="inline-start" />
                                下载凭据 CSV
                            </Button>
                        </div>
                        <div className="overflow-hidden rounded-lg border bg-background">
                            <Table className="min-w-[74rem]">
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-[11%]">账号模式</TableHead>
                                        <TableHead className="w-[15%]">用户名</TableHead>
                                        <TableHead className="w-[21%]">邮箱</TableHead>
                                        <TableHead className="w-[12%]">姓名</TableHead>
                                        <TableHead className="w-[9%]">角色</TableHead>
                                        <TableHead className="w-[16%]">组织</TableHead>
                                        <TableHead className="w-[16%]">临时密码</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {importState.credentials.map((credential) => (
                                        <TableRow key={credential.username}>
                                            <TableCell>
                                                <Badge variant={credential.mode === "open" ? "secondary" : "outline"}>
                                                    {credential.mode === "open" ? "开放账户" : "统一账户"}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="font-mono text-xs break-all whitespace-normal">
                                                {credential.username}
                                            </TableCell>
                                            <TableCell className="font-mono text-xs break-all whitespace-normal">
                                                {credential.email ?? "—"}
                                            </TableCell>
                                            <TableCell className="whitespace-normal">{credential.displayName}</TableCell>
                                            <TableCell>
                                                <Badge variant={credential.role === "admin" ? "default" : "secondary"}>
                                                    {roleLabel(credential.role)}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="whitespace-normal text-muted-foreground">
                                                {credential.organizationId
                                                    ? (organizations.find(
                                                          (organization) => organization.id === credential.organizationId
                                                      )?.name ?? credential.organizationId)
                                                    : "—"}
                                            </TableCell>
                                            <TableCell className="whitespace-normal">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="min-w-0 font-mono text-xs break-all select-all">
                                                        {credential.password}
                                                    </span>
                                                    <Button
                                                        aria-label={
                                                            copiedUsername === credential.username
                                                                ? "已复制临时密码"
                                                                : "复制临时密码"
                                                        }
                                                        className="shrink-0"
                                                        onClick={() => copyPassword(credential.username, credential.password)}
                                                        size="icon-lg"
                                                        type="button"
                                                        variant="ghost">
                                                        {copiedUsername === credential.username ? (
                                                            <Check aria-hidden="true" />
                                                        ) : (
                                                            <Copy aria-hidden="true" />
                                                        )}
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </section>
                ) : null}
            </div>
        </section>
    );
}
