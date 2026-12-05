import { Badge } from "@zentrix/ui/components/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/ui/components/card";
import { Table, TableBody, TableCell, TableRow } from "@zentrix/ui/components/table";
import { BookOpen, Check, ClipboardCheck, Code2, GraduationCap, ShieldCheck, Terminal, Users } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ButtonLink } from "@/components/button-link";
import { entryPoints } from "@/lib/entry-points";

const groupKeys = ["courses", "checks", "notebook", "grading", "classes", "access", "runtime"] as const;
const pointKeys = ["a", "b", "c", "d"] as const;
const statusKeys = ["apps", "tests", "hidden", "escape", "trial"] as const;

const groupIcons = {
    courses: BookOpen,
    checks: ClipboardCheck,
    notebook: Code2,
    grading: GraduationCap,
    classes: Users,
    access: ShieldCheck,
    runtime: Terminal,
} as const;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("meta");
    return { title: t("featuresTitle"), description: t("featuresDescription") };
}

export default async function FeaturesPage() {
    const [t, nav] = await Promise.all([getTranslations("features"), getTranslations("nav")]);

    const stateLabels: Record<string, string> = {
        done: t("status.states.done"),
        paused: t("status.states.paused"),
        pending: t("status.states.pending"),
    };

    function stateVariant(state: string): "default" | "secondary" | "outline" {
        if (state === "done") return "default";
        if (state === "paused") return "secondary";
        return "outline";
    }

    return (
        <>
            <section className="border-b border-border/60 bg-muted/30">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <Badge variant="outline">{nav("features")}</Badge>
                    <h1 className="mt-4 max-w-3xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl lg:text-5xl">
                        {t("intro.title")}
                    </h1>
                    <p className="mt-4 max-w-2xl text-muted-foreground">{t("intro.deck")}</p>
                </div>
            </section>

            <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {groupKeys.map((key) => {
                        const Icon = groupIcons[key];

                        return (
                            <Card key={key}>
                                <CardHeader>
                                    <div className="mb-2 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                        <Icon className="size-4" />
                                    </div>
                                    <CardTitle>{t(`groups.${key}.title`)}</CardTitle>
                                    <CardDescription>{t(`groups.${key}.body`)}</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <ul className="flex flex-col gap-2">
                                        {pointKeys.map((point) => (
                                            <li key={point} className="flex items-start gap-2 text-sm">
                                                <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                                                {t(`groups.${key}.points.${point}`)}
                                            </li>
                                        ))}
                                    </ul>
                                </CardContent>
                            </Card>
                        );
                    })}
                </div>
            </section>

            <section className="border-t border-border/60 bg-muted/30">
                <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1fr_2fr]">
                    <div>
                        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("status.title")}</h2>
                        <p className="mt-3 max-w-sm text-sm text-muted-foreground">{t("status.note")}</p>
                    </div>
                    <Card>
                        <CardContent>
                            <Table>
                                <TableBody>
                                    {statusKeys.map((key) => {
                                        const state = t(`status.rows.${key}.state`);

                                        return (
                                            <TableRow key={key}>
                                                <TableCell className="font-medium whitespace-normal">
                                                    {t(`status.rows.${key}.label`)}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant={stateVariant(state)}>{stateLabels[state] ?? state}</Badge>
                                                </TableCell>
                                                <TableCell className="whitespace-normal text-muted-foreground">
                                                    {t(`status.rows.${key}.value`)}
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </div>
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
