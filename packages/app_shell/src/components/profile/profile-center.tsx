"use client";

import { useActionState, useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
    ArrowLeft,
    CalendarDays,
    Fingerprint,
    KeyRound,
    LogOut,
    Mail,
    Save,
    ShieldCheck,
    Trash2,
    Upload,
    UserRound,
} from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@zentrix/package-shadcn_ui/components/avatar";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { Button, buttonVariants } from "@zentrix/package-shadcn_ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/package-shadcn_ui/components/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@zentrix/package-shadcn_ui/components/field";
import { Input } from "@zentrix/package-shadcn_ui/components/input";
import { Separator } from "@zentrix/package-shadcn_ui/components/separator";
import { Spinner } from "@zentrix/package-shadcn_ui/components/spinner";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription } from "@zentrix/package-shadcn_ui/components/alert";
import { cn } from "@zentrix/package-shadcn_ui/lib/utils";

import { SignOutForm } from "../auth/sign-out-form";

export type ProfileUpdateState = { status?: "success" | "error"; message?: string };

export type ProfileCenterProfile = {
    display_name: string;
    username: string;
    email: string | null;
    avatar_url: string | null;
    account_mode: "unified" | "open";
    status: string;
    created_at: string;
};

function initials(value: string) {
    return Array.from(value.trim()).slice(0, 2).join("").toUpperCase();
}

function formatJoinedAt(value: string) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeZone: "Asia/Shanghai" }).format(date);
}

export function ProfileCenter({
    profile,
    roleLabel,
    description,
    action,
    signOutAction,
    changePasswordHref,
    backHref,
    backLabel = "返回",
    children,
}: {
    profile: ProfileCenterProfile;
    roleLabel: string;
    description: string;
    action: (previous: ProfileUpdateState, data: FormData) => Promise<ProfileUpdateState>;
    signOutAction: () => Promise<void>;
    changePasswordHref?: string;
    backHref?: string;
    backLabel?: string;
    children?: ReactNode;
}) {
    const fieldId = useId();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [state, formAction, pending] = useActionState(action, {});
    const [displayName, setDisplayName] = useState(profile.display_name);
    const [email, setEmail] = useState(profile.email ?? "");
    const [preview, setPreview] = useState<string | null>(profile.avatar_url);
    const [removeAvatar, setRemoveAvatar] = useState(false);

    useEffect(() => {
        setDisplayName(profile.display_name);
        setEmail(profile.email ?? "");
        setPreview(profile.avatar_url);
        setRemoveAvatar(false);
    }, [profile.display_name, profile.email, profile.avatar_url]);

    useEffect(() => {
        return () => {
            if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
        };
    }, [preview]);

    useEffect(() => {
        if (state.status === "success" && fileInputRef.current) fileInputRef.current.value = "";
    }, [state]);

    const onFileChange = (file: File | undefined) => {
        if (!file) return;
        setRemoveAvatar(false);
        setPreview(URL.createObjectURL(file));
    };

    const clearAvatar = () => {
        setRemoveAvatar(true);
        setPreview(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const displayValue = displayName.trim() || profile.display_name;
    const active = profile.status === "active";

    return (
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-8 md:px-8 md:py-10 xl:px-10 2xl:px-12">
            {backHref ? (
                <Link className={cn(buttonVariants({ variant: "ghost", className: "min-h-11 w-fit px-2" }))} href={backHref}>
                    <ArrowLeft aria-hidden="true" data-icon="inline-start" />
                    {backLabel}
                </Link>
            ) : null}
            <header className="flex flex-col gap-2">
                <p className="flex items-center gap-2 text-sm font-medium text-primary">
                    <UserRound aria-hidden="true" className="size-4" />
                    账号
                </p>
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">个人中心</h1>
                <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">{description}</p>
            </header>

            <div className="flex w-full flex-col gap-6">
                <Card className="relative gap-0 overflow-hidden py-0">
                    <div
                        aria-hidden="true"
                        className="h-24 bg-gradient-to-r from-primary/20 via-primary/10 to-transparent sm:h-28"
                    />
                    <div className="px-5 pb-6 sm:px-6">
                        <div className="-mt-12 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                            <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end">
                                <Avatar className="size-24 rounded-full bg-card shadow-sm ring-4 ring-card">
                                    {preview ? (
                                        <AvatarImage alt={`${displayValue}的头像`} className="rounded-full" src={preview} />
                                    ) : null}
                                    <AvatarFallback className="rounded-full bg-primary/15 text-2xl font-semibold text-primary">
                                        {initials(displayValue)}
                                    </AvatarFallback>
                                </Avatar>
                                <div className="flex min-w-0 flex-col gap-1.5 pb-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2 className="truncate text-2xl font-semibold tracking-tight">{displayValue}</h2>
                                        <Badge variant="secondary">{roleLabel}</Badge>
                                        <Badge variant="outline">
                                            {profile.account_mode === "open" ? "开放账户" : "统一账户"}
                                        </Badge>
                                        <Badge variant={active ? "default" : "destructive"}>
                                            {active ? "已启用" : "已停用"}
                                        </Badge>
                                    </div>
                                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                                        <span className="flex items-center gap-1.5">
                                            {profile.account_mode === "open" ? (
                                                <Mail aria-hidden="true" className="size-3.5" />
                                            ) : (
                                                <Fingerprint aria-hidden="true" className="size-3.5" />
                                            )}
                                            <span className="font-mono">
                                                {profile.account_mode === "open"
                                                    ? (profile.email ?? "已验证邮箱缺失")
                                                    : `ID: ${profile.username}`}
                                            </span>
                                        </span>
                                    </p>
                                </div>
                            </div>
                            <p className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                                <CalendarDays aria-hidden="true" className="size-3.5" />
                                加入于 {formatJoinedAt(profile.created_at)}
                            </p>
                        </div>
                    </div>
                </Card>

                <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)]">
                    <Card className="gap-0 py-0">
                        <CardHeader className="border-b py-5">
                            <CardTitle id={`${fieldId}-profile-form-title`}>编辑个人资料</CardTitle>
                            <CardDescription>修改展示姓名、邮箱/ID 与头像，保存后立即生效。</CardDescription>
                        </CardHeader>
                        <CardContent className="py-5">
                            <form action={formAction} className="flex flex-col gap-5">
                                <div className="flex flex-col gap-4 rounded-xl border border-dashed p-4 sm:flex-row sm:items-center">
                                    <Avatar className="size-16 rounded-full">
                                        {preview ? (
                                            <AvatarImage
                                                alt={`${displayValue}的头像预览`}
                                                className="rounded-full"
                                                src={preview}
                                            />
                                        ) : null}
                                        <AvatarFallback className="rounded-full bg-primary/15 text-lg font-semibold text-primary">
                                            {initials(displayValue)}
                                        </AvatarFallback>
                                    </Avatar>
                                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Button
                                                className="min-h-10"
                                                onClick={() => fileInputRef.current?.click()}
                                                type="button"
                                                variant="outline">
                                                <Upload aria-hidden="true" data-icon="inline-start" />
                                                选择头像
                                            </Button>
                                            {preview ? (
                                                <Button
                                                    className="min-h-10"
                                                    onClick={clearAvatar}
                                                    type="button"
                                                    variant="destructive">
                                                    <Trash2 aria-hidden="true" data-icon="inline-start" />
                                                    移除头像
                                                </Button>
                                            ) : null}
                                            <input
                                                accept="image/png,image/jpeg,image/webp,image/gif"
                                                className="sr-only"
                                                id={`${fieldId}-avatar`}
                                                name="avatar"
                                                onChange={(event) => onFileChange(event.target.files?.[0])}
                                                ref={fileInputRef}
                                                type="file"
                                            />
                                        </div>
                                        <p className="text-xs leading-5 text-muted-foreground">
                                            支持 PNG、JPEG、WebP、GIF，最大 2 MB。头像存储于 Vercel Blob。
                                        </p>
                                    </div>
                                    <input name="removeAvatar" type="hidden" value={removeAvatar ? "true" : "false"} />
                                </div>

                                <FieldGroup className="gap-4">
                                    <Field>
                                        <FieldLabel htmlFor={`${fieldId}-display-name`}>姓名</FieldLabel>
                                        <Input
                                            autoComplete="name"
                                            className="min-h-11"
                                            id={`${fieldId}-display-name`}
                                            maxLength={80}
                                            name="displayName"
                                            onChange={(event) => setDisplayName(event.target.value)}
                                            required
                                            value={displayName}
                                        />
                                        <FieldDescription>显示在侧栏、课程与班级成员列表中。</FieldDescription>
                                    </Field>
                                    {profile.account_mode === "open" ? (
                                        <Field>
                                            <FieldLabel htmlFor={`${fieldId}-email`}>邮箱</FieldLabel>
                                            <Input
                                                autoComplete="email"
                                                className="min-h-11"
                                                id={`${fieldId}-email`}
                                                maxLength={254}
                                                name="email"
                                                onChange={(event) => setEmail(event.target.value)}
                                                placeholder="name@example.com"
                                                required
                                                type="email"
                                                value={email}
                                            />
                                            <FieldDescription>
                                                用于登录与账号验证；修改后会同步更新登录邮箱，请使用新邮箱登录。
                                            </FieldDescription>
                                        </Field>
                                    ) : (
                                        <Field>
                                            <FieldLabel htmlFor={`${fieldId}-id`}>ID</FieldLabel>
                                            <Input
                                                className="min-h-11 font-mono"
                                                disabled
                                                id={`${fieldId}-id`}
                                                readOnly
                                                value={profile.username}
                                            />
                                            <FieldDescription>
                                                统一账户使用此 ID 登录，不可修改。
                                            </FieldDescription>
                                        </Field>
                                    )}
                                </FieldGroup>

                                {state.message ? (
                                    <ToastAlert
                                        id="profile-update-result"
                                        role={state.status === "error" ? "alert" : "status"}
                                        variant={state.status === "error" ? "destructive" : "default"}>
                                        <AlertDescription>{state.message}</AlertDescription>
                                    </ToastAlert>
                                ) : null}

                                <div className="flex flex-wrap items-center gap-3">
                                    <Button className="min-h-11" disabled={pending} type="submit">
                                        {pending ? (
                                            <Spinner aria-hidden="true" data-icon="inline-start" />
                                        ) : (
                                            <Save aria-hidden="true" data-icon="inline-start" />
                                        )}
                                        {pending ? "正在保存…" : "保存资料"}
                                    </Button>
                                    <p className="text-xs text-muted-foreground">头像与资料会写入当前账号。</p>
                                </div>
                            </form>
                        </CardContent>
                    </Card>

                    <div className="flex flex-col gap-6">
                        <Card className="gap-0 py-0">
                            <CardHeader className="border-b py-5">
                                <CardTitle>账号信息</CardTitle>
                                <CardDescription>
                                    {profile.account_mode === "open"
                                        ? "开放账户使用邮箱登录。"
                                        : "统一账户使用 ID 登录。"}
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="py-1">
                                <dl>
                                    {[
                                        {
                                            label: "登录方式",
                                            value: profile.account_mode === "open" ? "开放账户" : "统一账户",
                                        },
                                        profile.account_mode === "open"
                                            ? {
                                                  label: "邮箱",
                                                  value: <span className="font-mono">{profile.email ?? "—"}</span>,
                                              }
                                            : {
                                                  label: "ID",
                                                  value: <span className="font-mono">{profile.username}</span>,
                                              },
                                        { label: "账号角色", value: roleLabel },
                                        {
                                            label: "账号状态",
                                            value: (
                                                <Badge variant={active ? "default" : "destructive"}>
                                                    {active ? "已启用" : "已停用"}
                                                </Badge>
                                            ),
                                        },
                                        { label: "注册时间", value: formatJoinedAt(profile.created_at) },
                                    ].map((item, index) => (
                                        <div key={item.label}>
                                            {index > 0 ? <Separator /> : null}
                                            <div className="flex items-center justify-between gap-3 py-3.5 text-sm">
                                                <dt className="text-muted-foreground">{item.label}</dt>
                                                <dd className="min-w-0 text-end font-medium [overflow-wrap:anywhere]">
                                                    {item.value}
                                                </dd>
                                            </div>
                                        </div>
                                    ))}
                                </dl>
                            </CardContent>
                        </Card>

                        {changePasswordHref ? (
                            <Card className="gap-4 py-5">
                                <div className="flex items-start gap-3 px-5">
                                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                                        <KeyRound aria-hidden="true" className="size-5" />
                                    </span>
                                    <div className="flex min-w-0 flex-col gap-1">
                                        <p className="text-sm font-medium">登录安全</p>
                                        <p className="text-sm leading-6 text-muted-foreground">
                                            需要修改密码时，前往主站统一改密页验证当前密码。
                                        </p>
                                    </div>
                                </div>
                                <div className="px-5">
                                    <Link
                                        className={cn(buttonVariants({ variant: "outline", className: "min-h-10 w-full" }))}
                                        href={changePasswordHref}>
                                        <ShieldCheck aria-hidden="true" data-icon="inline-start" />
                                        修改密码
                                    </Link>
                                </div>
                            </Card>
                        ) : null}
                    </div>
                </div>

                {children}

                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card px-5 py-4">
                    <div className="flex items-start gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                            <LogOut aria-hidden="true" className="size-5" />
                        </span>
                        <div className="flex flex-col gap-0.5">
                            <p className="text-sm font-medium">退出当前会话</p>
                            <p className="text-sm text-muted-foreground">在共用设备上工作时，请记得退出登录。</p>
                        </div>
                    </div>
                    <SignOutForm action={signOutAction} />
                </div>
            </div>
        </div>
    );
}
