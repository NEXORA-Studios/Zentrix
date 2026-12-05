import { Alert, AlertDescription, AlertTitle } from "@zentrix/ui/components/alert";
import { Badge } from "@zentrix/ui/components/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/ui/components/card";
import { Table, TableBody, TableCell, TableRow } from "@zentrix/ui/components/table";
import { Cpu, Database, Info, LayoutDashboard, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ButtonLink } from "@/components/button-link";
import { contactEmails } from "@/lib/entry-points";

const paragraphKeys = ["first", "second"] as const;
const principleKeys = ["data", "execution", "permissions", "interface"] as const;
const stackKeys = ["apps", "data", "execution", "license", "status"] as const;

const principleIcons = {
    data: Database,
    execution: Cpu,
    permissions: ShieldCheck,
    interface: LayoutDashboard,
} as const;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("meta");
    return { title: t("aboutTitle"), description: t("aboutDescription") };
}

export default async function AboutPage() {
    const [t, nav] = await Promise.all([getTranslations("about"), getTranslations("nav")]);

    return (
        <>
            <section className="border-b border-border/60 bg-muted/30">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <Badge variant="outline">{nav("about")}</Badge>
                    <h1 className="mt-4 max-w-3xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl lg:text-5xl">
                        {t("intro.title")}
                    </h1>
                    <p className="mt-4 max-w-2xl text-muted-foreground">{t("intro.deck")}</p>
                </div>
            </section>

            <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                <div className="grid gap-8 lg:grid-cols-[1fr_2fr]">
                    <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("why.title")}</h2>
                    <div className="flex max-w-2xl flex-col gap-4">
                        {paragraphKeys.map((key) => (
                            <p key={key} className="text-muted-foreground">
                                {t(`why.paragraphs.${key}`)}
                            </p>
                        ))}
                    </div>
                </div>
            </section>

            <section className="border-y border-border/60 bg-muted/30">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("principles.title")}</h2>
                    <div className="mt-8 grid gap-4 md:grid-cols-2">
                        {principleKeys.map((key) => {
                            const Icon = principleIcons[key];

                            return (
                                <Card key={key}>
                                    <CardHeader>
                                        <div className="mb-2 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                            <Icon className="size-4" />
                                        </div>
                                        <CardTitle>{t(`principles.items.${key}.title`)}</CardTitle>
                                        <CardDescription>{t(`principles.items.${key}.body`)}</CardDescription>
                                    </CardHeader>
                                </Card>
                            );
                        })}
                    </div>
                </div>
            </section>

            <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                <div className="grid gap-8 lg:grid-cols-[1fr_2fr]">
                    <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("stack.title")}</h2>
                    <Card>
                        <CardContent>
                            <Table>
                                <TableBody>
                                    {stackKeys.map((key) => (
                                        <TableRow key={key}>
                                            <TableCell className="w-32 font-medium whitespace-normal">
                                                {t(`stack.items.${key}.label`)}
                                            </TableCell>
                                            <TableCell className="whitespace-normal text-muted-foreground">
                                                {t(`stack.items.${key}.value`)}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </div>
            </section>

            <section className="border-t border-border/60 bg-muted/30">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <Alert>
                        <Info />
                        <AlertTitle>{t("status.title")}</AlertTitle>
                        <AlertDescription>
                            <p>{t("status.body")}</p>
                            <p className="font-medium text-foreground">{t("status.note")}</p>
                        </AlertDescription>
                    </Alert>
                </div>
            </section>

            <section className="border-t border-border/60">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <Card>
                        <CardContent className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <h2 className="text-2xl font-semibold tracking-tight">{t("contact.title")}</h2>
                                <p className="mt-2 max-w-xl text-sm text-muted-foreground">{t("contact.body")}</p>
                            </div>
                            <div className="flex flex-col gap-2">
                                {contactEmails.map((email) => (
                                    <ButtonLink key={email} href={`mailto:${email}`} variant="outline">
                                        {email}
                                    </ButtonLink>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </section>
        </>
    );
}
