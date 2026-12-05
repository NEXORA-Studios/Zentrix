import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@zentrix/ui/components/accordion";
import { Badge } from "@zentrix/ui/components/badge";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@zentrix/ui/components/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@zentrix/ui/components/table";
import { Check } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ButtonLink } from "@/components/button-link";
import { contactEmails } from "@/lib/entry-points";

const freePointKeys = ["a", "b", "c", "d"] as const;
const commercialPointKeys = ["a", "b", "c", "d", "e"] as const;
const rowKeys = ["selfUse", "modify", "network", "binary", "combine", "support", "trademark"] as const;
const faqKeys = ["school", "intranet", "platform", "private", "rename"] as const;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("meta");
    return { title: t("pricingTitle"), description: t("pricingDescription") };
}

export default async function PricingPage() {
    const [t, nav] = await Promise.all([getTranslations("pricing"), getTranslations("nav")]);

    return (
        <>
            <section className="border-b border-border/60 bg-muted/30">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <Badge variant="outline">{nav("pricing")}</Badge>
                    <h1 className="mt-4 max-w-3xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl lg:text-5xl">
                        {t("intro.title")}
                    </h1>
                    <p className="mt-4 max-w-2xl text-muted-foreground">{t("intro.deck")}</p>
                </div>
            </section>

            <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle>{t("plans.free.name")}</CardTitle>
                            <CardDescription>{t("plans.free.description")}</CardDescription>
                            <CardAction>
                                <Badge variant="secondary">{t("plans.free.price")}</Badge>
                            </CardAction>
                        </CardHeader>
                        <CardContent>
                            <ul className="flex flex-col gap-2">
                                {freePointKeys.map((key) => (
                                    <li key={key} className="flex items-start gap-2 text-sm">
                                        <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                                        {t(`plans.free.points.${key}`)}
                                    </li>
                                ))}
                            </ul>
                        </CardContent>
                        <CardFooter>
                            <ButtonLink href="/features" variant="outline" className="w-full">
                                {t("plans.free.action")}
                            </ButtonLink>
                        </CardFooter>
                    </Card>

                    <Card className="ring-primary">
                        <CardHeader>
                            <CardTitle>{t("plans.commercial.name")}</CardTitle>
                            <CardDescription>{t("plans.commercial.description")}</CardDescription>
                            <CardAction>
                                <Badge>{t("plans.commercial.price")}</Badge>
                            </CardAction>
                        </CardHeader>
                        <CardContent>
                            <ul className="flex flex-col gap-2">
                                {commercialPointKeys.map((key) => (
                                    <li key={key} className="flex items-start gap-2 text-sm">
                                        <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                                        {t(`plans.commercial.points.${key}`)}
                                    </li>
                                ))}
                            </ul>
                        </CardContent>
                        <CardFooter>
                            <ButtonLink
                                href={`mailto:${contactEmails[0]}?subject=ZENTRIX%20commercial%20licence`}
                                className="w-full">
                                {t("plans.commercial.action")}
                            </ButtonLink>
                        </CardFooter>
                    </Card>
                </div>
            </section>

            <section className="border-y border-border/60 bg-muted/30">
                <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("comparison.title")}</h2>
                    <Card className="mt-6">
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>{t("comparison.taskHeader")}</TableHead>
                                        <TableHead>{t("comparison.agplHeader")}</TableHead>
                                        <TableHead>{t("comparison.commercialHeader")}</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {rowKeys.map((key) => (
                                        <TableRow key={key}>
                                            <TableCell className="font-medium whitespace-normal">
                                                {t(`comparison.rows.${key}.task`)}
                                            </TableCell>
                                            <TableCell className="whitespace-normal text-muted-foreground">
                                                {t(`comparison.rows.${key}.agpl`)}
                                            </TableCell>
                                            <TableCell className="whitespace-normal text-muted-foreground">
                                                {t(`comparison.rows.${key}.commercial`)}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </div>
            </section>

            <section className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6 sm:py-20">
                <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("faq.title")}</h2>
                <Card className="mt-6">
                    <CardContent>
                        <Accordion>
                            {faqKeys.map((key) => (
                                <AccordionItem key={key} value={key}>
                                    <AccordionTrigger>{t(`faq.items.${key}.q`)}</AccordionTrigger>
                                    <AccordionContent className="text-muted-foreground">
                                        {t(`faq.items.${key}.a`)}
                                    </AccordionContent>
                                </AccordionItem>
                            ))}
                        </Accordion>
                    </CardContent>
                </Card>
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
