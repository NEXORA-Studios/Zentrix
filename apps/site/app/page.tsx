import { Badge } from "@zentrix/ui/components/badge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@zentrix/ui/components/card";
import { Separator } from "@zentrix/ui/components/separator";
import { ArrowRight, ArrowUpRight, GraduationCap, Presentation, ShieldCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { ButtonLink } from "@/components/button-link";
import { entryPoints } from "@/lib/entry-points";

const flowSteps = ["build", "schedule", "lab", "grade", "govern"] as const;

const entries = [
    { key: "student", href: entryPoints.student, Icon: GraduationCap },
    { key: "teacher", href: entryPoints.teacher, Icon: Presentation },
    { key: "moderator", href: entryPoints.moderator, Icon: ShieldCheck },
] as const;

export default async function HomePage() {
    const t = await getTranslations("home");

    const spec = [
        { label: t("spec.runtimeLabel"), value: t("ownership.runtime") },
        { label: t("spec.dataLabel"), value: t("ownership.data") },
        { label: t("spec.executorLabel"), value: t("ownership.executor") },
        { label: t("spec.licenseLabel"), value: t("ownership.license") },
    ];

    return (
        <>
            <section className="border-b border-border/60">
                <div className="mx-auto flex w-full max-w-6xl flex-col items-center px-4 py-20 text-center sm:px-6 sm:py-28">
                    <Badge variant="secondary">{t("hero.badge")}</Badge>
                    <h1 className="mt-6 max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl">
                        {t("hero.title")}
                    </h1>
                    <p className="mt-5 max-w-2xl text-base text-muted-foreground sm:text-lg">{t("hero.deck")}</p>
                    <div className="mt-8 flex flex-wrap justify-center gap-3">
                        <ButtonLink href={entryPoints.student} size="lg" className="h-10 px-5">
                            {t("hero.primary")}
                            <ArrowRight data-icon="inline-end" />
                        </ButtonLink>
                        <ButtonLink href="/features" size="lg" variant="outline" className="h-10 px-5">
                            {t("hero.secondary")}
                        </ButtonLink>
                    </div>
                </div>
            </section>

            <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                <div className="flex flex-col gap-2">
                    <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("entries.title")}</h2>
                    <p className="max-w-2xl text-sm text-muted-foreground">{t("entries.subtitle")}</p>
                </div>
                <div className="mt-8 grid gap-4 md:grid-cols-3">
                    {entries.map(({ key, href, Icon }) => (
                        <Card key={key} className="flex flex-col">
                            <CardHeader>
                                <div className="mb-2 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                    <Icon className="size-4" />
                                </div>
                                <CardTitle>{t(`entries.${key}.name`)}</CardTitle>
                                <CardDescription>{t(`entries.${key}.description`)}</CardDescription>
                            </CardHeader>
                            <CardFooter className="mt-auto">
                                <ButtonLink href={href} variant="outline" className="w-full">
                                    {t("entries.action")}
                                    <ArrowUpRight data-icon="inline-end" />
                                </ButtonLink>
                            </CardFooter>
                        </Card>
                    ))}
                </div>
            </section>

            <section className="border-y border-border/60 bg-muted/30">
                <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-2">
                    <div>
                        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("flow.title")}</h2>
                        <p className="mt-3 max-w-md text-sm text-muted-foreground">{t("flow.subtitle")}</p>
                    </div>
                    <Card>
                        <CardContent className="py-2">
                            {flowSteps.map((step, index) => (
                                <div key={step}>
                                    {index > 0 ? <Separator /> : null}
                                    <div className="flex gap-4 py-4">
                                        <Badge variant="outline" className="h-6 w-8 shrink-0 justify-center font-mono">
                                            {String(index + 1).padStart(2, "0")}
                                        </Badge>
                                        <div>
                                            <h3 className="text-sm font-medium">{t(`flow.steps.${step}.title`)}</h3>
                                            <p className="mt-1 text-sm text-muted-foreground">{t(`flow.steps.${step}.body`)}</p>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                </div>
            </section>

            <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                <Card className="bg-primary text-primary-foreground">
                    <CardContent className="grid gap-8 p-6 sm:p-8 lg:grid-cols-2">
                        <div>
                            <h2 className="text-2xl font-semibold tracking-tight">{t("ownership.title")}</h2>
                            <p className="mt-3 max-w-md text-sm text-primary-foreground/80">{t("ownership.body")}</p>
                        </div>
                        <dl className="flex flex-col gap-3">
                            {spec.map((item) => (
                                <div
                                    key={item.label}
                                    className="flex flex-col gap-1 border-b border-primary-foreground/20 pb-3 last:border-0 last:pb-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
                                    <dt className="text-xs text-primary-foreground/70">{item.label}</dt>
                                    <dd className="font-mono text-xs">{item.value}</dd>
                                </div>
                            ))}
                        </dl>
                    </CardContent>
                </Card>
            </section>

            <section className="border-t border-border/60">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <Card>
                        <CardContent className="flex flex-col items-center gap-4 p-8 text-center sm:p-12">
                            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("cta.title")}</h2>
                            <p className="max-w-xl text-sm text-muted-foreground">{t("cta.body")}</p>
                            <div className="mt-2 flex flex-wrap justify-center gap-3">
                                <ButtonLink href={entryPoints.student}>{t("cta.primary")}</ButtonLink>
                                <ButtonLink href="/pricing" variant="outline">
                                    {t("cta.secondary")}
                                </ButtonLink>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </section>
        </>
    );
}
