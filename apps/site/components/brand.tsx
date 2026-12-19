import { cn } from "@zentrix/ui/lib/utils";
import Image from "next/image";
import Link from "next/link";

type BrandProps = {
    name: string;
    nameZh?: string;
    separator?: boolean;
    className?: string;
};

export function Brand({ name, nameZh, separator, className }: BrandProps) {
    return (
        <Link
            href="/"
            className={cn(
                "flex items-center gap-2 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none",
                className
            )}>
            <Image src="/images/zentrix-logo.png" alt="" width={28} height={28} className="size-7 rounded-md" />
            <span className="text-sm font-semibold tracking-tight">{name}</span>
            {nameZh ? (
                <>
                    {separator ? (
                        <span aria-hidden className="hidden text-xs text-muted-foreground sm:inline">
                            /
                        </span>
                    ) : null}
                    <span className="hidden text-xs font-normal text-muted-foreground sm:inline">{nameZh}</span>
                </>
            ) : null}
        </Link>
    );
}
