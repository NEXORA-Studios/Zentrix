/**
 * UI_PLAN = `
 * 页面结构：管理员登录表单：账号、密码、提交、错误反馈；按 next 参数登录后跳转，并提示密码更新状态。
 * 数据与交互接入：接现有 LoginForm 与认证 action；searchParams 和 locale 已解析。
 * `;
 */
export default async function ModeratorLoginPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = await getTranslations();
    //     const params = await searchParams;
    //     const startupError =
    //         params.status === "unavailable"
    //             ? t("login.errors.unavailable")
    //             : params.status === "wrong-role"
    //               ? t("login.errors.wrongRole")
    //               : null;
    //     return (
    //         <main className="min-h-dvh bg-background text-foreground">
    //             <header className="flex min-h-16 items-center justify-between border-b border-border px-4 sm:px-8">
    //                 <a
    //                     aria-label="ZENTRIX"
    //                     className="flex min-h-11 items-center gap-2 rounded-md font-bold focus-visible:outline-2 focus-visible:outline-ring"
    //                     href="/">
    //                     <span
    //                         aria-hidden="true"
    //                         className="grid size-8 place-items-center rounded-md bg-primary text-primary-foreground">
    //                         Z
    //                     </span>
    //                     ZENTRIX
    //                 </a>
    //                 <div className="flex items-center gap-2">
    //                     <ThemeToggle />
    //                     <LocaleToggle />
    //                 </div>
    //             </header>
    //             <div className="mx-auto grid min-h-[calc(100dvh-4rem)] w-full max-w-6xl items-center gap-10 px-5 py-10 md:grid-cols-[minmax(0,1fr)_minmax(19rem,25rem)] md:px-10">
    //                 <section className="hidden max-w-xl md:block">
    //                     <p className="text-sm font-semibold text-primary">ZENTRIX</p>
    //                     <h2 className="mt-3 text-3xl leading-tight font-semibold">{t("login.tagline")}</h2>
    //                     <p className="mt-4 max-w-lg leading-7 text-muted-foreground">{t("login.description")}</p>
    //                 </section>
    //                 <Card
    //                     aria-labelledby="login-title"
    //                     className="w-full [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(8)]">
    //                     <CardHeader>
    //                         <CardTitle>
    //                             <h1 className="text-xl font-semibold" id="login-title">
    //                                 {t("login.title")}
    //                             </h1>
    //                         </CardTitle>
    //                         <CardDescription>{t("login.subtitle")}</CardDescription>
    //                     </CardHeader>
    //                     <CardContent className="flex flex-col gap-4">
    //                         {startupError ? (
    //                             <Alert variant="destructive" className="mb-4" role="alert">
    //                                 <AlertDescription>{startupError}</AlertDescription>
    //                             </Alert>
    //                         ) : null}
    //                         <LoginForm />
    //                     </CardContent>
    //                 </Card>
    //             </div>
    //         </main>
    //     );
    // ===== 原始 UI 实现结束 =====
}
