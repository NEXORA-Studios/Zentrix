import Link from "next/link";
import type { ComponentProps } from "react";
import { requireTeacher } from "@/lib/teacher-session";
import { portalHref } from "@/lib/workspace";

export default async function TeacherLink({ href, ...props }: ComponentProps<typeof Link> & { href: string }) {
    const { workspace } = await requireTeacher();
    return <Link {...props} href={portalHref(href, workspace)} />;
}
