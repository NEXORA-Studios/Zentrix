import { Badge } from "@zentrix/ui/components/badge";

import { ButtonLink } from "@/components/button-link";

export default function NotFound() {
    return (
        <section className="mx-auto flex min-h-[60vh] w-full max-w-6xl flex-col items-center justify-center px-4 py-20 text-center sm:px-6">
            <Badge variant="outline">404</Badge>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">这个页面不存在。</h1>
            <p className="mt-3 max-w-md text-sm text-muted-foreground">地址可能写错了，或者页面已经移走。</p>
            <ButtonLink href="/" className="mt-6">
                回到首页
            </ButtonLink>
        </section>
    );
}
