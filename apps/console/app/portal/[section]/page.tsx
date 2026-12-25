import { notFound } from "next/navigation";
import { portalMenu } from "@/lib/portal-menu";

export default async function PortalSectionPage({ params }: { params: Promise<{ section: string }> }) {
    const { section } = await params;
    if (!portalMenu.some((group) => group.children?.some((item) => item.value === `/portal/${section}`))) {
        notFound();
    }
    return null;
}
