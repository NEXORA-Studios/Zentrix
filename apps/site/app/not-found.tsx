import { Badge } from "@zentrix/ui/components/badge";
import { getTranslations } from "next-intl/server";

import { ButtonLink } from "@/components/button-link";

export default async function NotFound() {
    const t = await getTranslations("notFound");

    return (
        <section className="mx-auto flex min-h-[60vh] w-full max-w-6xl flex-col items-center justify-center px-4 py-20 text-center sm:px-6">
            <Badge variant="outline">404</Badge>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">{t("title")}</h1>
            <p className="mt-3 max-w-md text-sm text-muted-foreground">{t("body")}</p>
            <ButtonLink href="/" className="mt-6">
                {t("action")}
            </ButtonLink>
        </section>
    );
}
