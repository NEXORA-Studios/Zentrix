import Link from "next/link";
import type { ComponentProps } from "react";
import { requireStudent } from "@/lib/student-session";
import { portalHref } from "@/lib/workspace";

export default async function StudentLink({ href, ...props }: ComponentProps<typeof Link> & { href: string }) {
    const { workspace } = await requireStudent();
    return <Link {...props} href={portalHref(href, workspace?.id)} />;
}
