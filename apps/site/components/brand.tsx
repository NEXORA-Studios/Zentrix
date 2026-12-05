import { cn } from "@zentrix/ui/lib/utils";
import Link from "next/link";

type BrandProps = {
    name: string;
    nameZh?: string;
    className?: string;
};

export function Brand({ name, nameZh, className }: BrandProps) {
    return (
        <Link
            href="/"
            className={cn(
                "flex items-center gap-2 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none",
                className
            )}>
            <span className="flex size-7 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
                Z
            </span>
            <span className="text-sm font-semibold tracking-tight">{name}</span>
            {nameZh ? <span className="hidden text-xs font-normal text-muted-foreground sm:inline">{nameZh}</span> : null}
        </Link>
    );
}
