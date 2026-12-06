import { redirect } from "next/navigation";

import { createRequestApi } from "@/lib/api";

export default async function Page() {
    const profile = await createRequestApi().profile();
    redirect(profile ? "/portal" : "/auth/login");
}
