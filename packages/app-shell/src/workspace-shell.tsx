import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { LocaleToggle } from "./locale-toggle";
import { ThemeToggle } from "./theme-provider";
import type { Locale } from "./locale";

export interface WorkspaceNavItem {
    label: string;
    href: string;
    icon: LucideIcon;
    badge?: string;
}

export interface WorkspaceShellProps {
    workspace: string;
    roleLabel: string;
    activeHref: string;
    items: WorkspaceNavItem[];
    locale: Locale;
    children: ReactNode;
}

export function WorkspaceShell({ workspace, roleLabel, activeHref, items, locale, children }: WorkspaceShellProps) {
    const shellText =
        locale === "en"
            ? { skip: "Skip to main content", nav: "Main navigation", settings: "Display settings", theme: "Theme" }
            : { skip: "跳至主要内容", nav: "主导航", settings: "显示设置", theme: "主题" };

    return (
        <div className="z-shell">
            <a className="z-skip-link" href="#main-content">
                {shellText.skip}
            </a>
            <aside className="z-sidebar" aria-label={`${workspace}${shellText.nav}`}>
                <a className="z-brand" href="/" aria-label={`${workspace}首页`}>
                    <span className="z-brand-mark" aria-hidden="true">
                        Z
                    </span>
                    <span className="z-brand-name">ZENTRIX</span>
                </a>
                <p className="z-workspace-name">{workspace}</p>
                <nav className="z-nav" aria-label={shellText.nav}>
                    {items.map(({ label, href, icon: Icon, badge }) => {
                        const current = href === activeHref;
                        return (
                            <a
                                aria-current={current ? "page" : undefined}
                                className={`z-nav-link${current ? "is-current" : ""}`}
                                href={href}
                                key={href}>
                                <Icon aria-hidden="true" className="z-nav-icon" />
                                <span>{label}</span>
                                {badge ? <span className="z-nav-badge">{badge}</span> : null}
                            </a>
                        );
                    })}
                </nav>
                <div className="z-sidebar-footer">
                    <span className="z-role-mark" aria-hidden="true">
                        {roleLabel.slice(0, 1)}
                    </span>
                    <div className="z-role-copy">
                        <span>{locale === "en" ? "Workspace" : "当前工作区"}</span>
                        <strong>{roleLabel}</strong>
                    </div>
                </div>
            </aside>
            <div className="z-main-column">
                <header className="z-topbar">
                    <div className="z-mobile-brand-row">
                        <a className="z-brand z-brand-mobile" href="/">
                            <span className="z-brand-mark" aria-hidden="true">
                                Z
                            </span>
                            <span className="z-brand-name">ZENTRIX</span>
                        </a>
                        <span className="z-mobile-role">{roleLabel}</span>
                    </div>
                    <div className="z-display-controls" aria-label={shellText.settings}>
                        <span className="z-control-label">{shellText.theme}</span>
                        <ThemeToggle locale={locale} />
                        <LocaleToggle locale={locale} />
                    </div>
                </header>
                <main className="z-main" id="main-content" tabIndex={-1}>
                    {children}
                </main>
                <nav className="z-mobile-nav" aria-label={shellText.nav}>
                    {items.map(({ label, href, icon: Icon }) => {
                        const current = href === activeHref;
                        return (
                            <a
                                aria-current={current ? "page" : undefined}
                                className={`z-mobile-nav-link${current ? "is-current" : ""}`}
                                href={href}
                                key={href}>
                                <Icon aria-hidden="true" />
                                <span>{label}</span>
                            </a>
                        );
                    })}
                </nav>
            </div>
        </div>
    );
}
