import { buttonVariants } from "@zentrix/ui/components/button";
import { cn } from "@zentrix/ui/lib/utils";
import Link from "next/link";
import type { ReactNode } from "react";

type VariantOptions = NonNullable<Parameters<typeof buttonVariants>[0]>;

type ButtonLinkProps = {
    href: string;
    variant?: VariantOptions["variant"];
    size?: VariantOptions["size"];
    className?: string;
    children: ReactNode;
};

/** A navigation link styled with the shared shadcn Button variants. */
export function ButtonLink({ href, variant = "default", size = "default", className, children }: ButtonLinkProps) {
    const classes = cn(buttonVariants({ variant, size }), className);

    if (/^(https?:|mailto:)/.test(href)) {
        return (
            <a href={href} className={classes}>
                {children}
            </a>
        );
    }

    return (
        <Link href={href} className={classes}>
            {children}
        </Link>
    );
}
