import { ButtonLink } from "@/components/button-link";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function NotFound() {
    return (
        <>
            <SiteHeader />
            <main id="main">
                <section className="mx-auto flex min-h-[60vh] w-full max-w-6xl flex-col items-center justify-center px-4 py-20 text-center sm:px-6">
                    <span className="opacity-50">404 NOT FOUND</span>
                    <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">这个页面不存在</h1>
                    <p className="mt-3 max-w-md text-sm text-muted-foreground">地址可能写错了，或者页面已经移走</p>
                    <ButtonLink href="/" className="mt-12">
                        回到首页
                    </ButtonLink>
                </section>
            </main>
            <SiteFooter />
        </>
    );
}
