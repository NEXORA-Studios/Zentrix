/**
 * UI_PLAN = `
 * 页面结构：登录表单：用户名/邮箱、密码、提交按钮；显示登录错误、URL searchParams 中的 next 跳转语义及密码修改状态提示。
 * 数据与交互接入：认证 UI 接入现有 LoginForm 客户端组件；页面读取 locale 与搜索参数，未登录守卫/认证动作由表单组件处理。
 * `;
 */
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = await getTranslations("login");
    //     const params = await searchParams;
    //     const startupError = params.status === "unavailable" ? t("errors.unavailable") : null;
    //
    //     return (
    //         <main className="min-h-dvh bg-background text-foreground">
    //             <header className="flex min-h-16 items-center justify-between border-b border-border px-4 sm:px-8">
    //                 <a
    //                     aria-label="ZENTRIX"
    //                     className="flex min-h-11 items-center gap-2 rounded-md text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    //                     href="/">
    //                     <span
    //                         aria-hidden="true"
    //                         className="grid size-8 place-items-center rounded-md bg-primary font-bold text-primary-foreground">
    //                         Z
    //                     </span>
    //                     <span className="text-sm font-bold">ZENTRIX</span>
    //                 </a>
    //                 <div className="flex items-center gap-2">
    //                     <ThemeToggle />
    //                     <LocaleToggle />
    //                 </div>
    //             </header>
    //             <div className="mx-auto grid min-h-[calc(100dvh-4rem)] w-full max-w-6xl items-center gap-10 px-5 py-10 md:grid-cols-[minmax(0,1fr)_minmax(19rem,25rem)] md:px-10">
    //                 <section className="hidden max-w-xl md:block">
    //                     <p className="text-sm font-semibold text-primary">ZENTRIX</p>
    //                     <h2 className="mt-3 text-3xl leading-tight font-semibold">{t("tagline")}</h2>
    //                     <p className="mt-4 max-w-lg leading-7 text-muted-foreground">{t("description")}</p>
    //                 </section>
    //                 <Card
    //                     aria-labelledby="login-title"
    //                     className="w-full [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(8)]">
    //                     <CardHeader>
    //                         <CardTitle>
    //                             <h1 className="text-xl font-semibold" id="login-title">
    //                                 {t("title")}
    //                             </h1>
    //                         </CardTitle>
    //                         <CardDescription>{t("subtitle")}</CardDescription>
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
