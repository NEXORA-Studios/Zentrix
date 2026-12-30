"use client";
import { useState, useRef, useId, useLayoutEffect, type CSSProperties, type ReactNode } from "react";
import { motion, useReducedMotion, AnimatePresence } from "motion/react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Undo02Icon, Tick02Icon, Cancel01Icon, Clock01Icon, Chat01Icon } from "@hugeicons/core-free-icons";

export type AccessScope = "once" | "session";
export type AccessDecision = "allow" | "deny" | null;
export interface AgentGateProps {
    title?: string;
    description?: string;
    icon?: ReactNode;
    decision?: AccessDecision;
    defaultScope?: AccessScope;
    showScope?: boolean;
    reversible?: boolean;
    onDecision?: (decision: AccessDecision, scope: AccessScope) => void;
    onScopeChange?: (scope: AccessScope) => void;
    width?: number;
    radius?: number;
    duration?: number;
    folderColor?: string;
    color?: string;
    surfaceColor?: string;
    className?: string;
    style?: CSSProperties;
}

const scopes: AccessScope[] = ["once", "session"];
const labels = { once: "Just once", session: "This session" };

export default function AgentGate({
    title = "Read project files?",
    description = "Atlas wants to read your project notes.",
    icon,
    decision: controlled,
    defaultScope = "once",
    showScope = true,
    reversible = true,
    onDecision,
    onScopeChange,
    width = 348,
    radius = 22,
    duration = 320,
    folderColor = "#ffbf4a",
    surfaceColor = "light-dark(#f5f5f6, #19191b)",
    color = "light-dark(#18181b, #fafafa)",
    className = "",
    style,
}: AgentGateProps = {}) {
    const [local, setLocal] = useState<AccessDecision>(null);
    const [selected, setSelected] = useState<AccessScope>(defaultScope);
    const decision = controlled === undefined ? local : controlled;
    const scope = showScope ? selected : "once";
    const settled = decision !== null;
    const allowed = decision === "allow";
    const group = useRef<HTMLDivElement>(null);
    const titleId = useId();
    const reduce = useReducedMotion();
    const time = reduce ? 0 : Math.max(duration, 0) / 1000;
    const spring = time ? { type: "spring" as const, duration: time, bounce: 0.12 } : { duration: 0 };
    const fade = { duration: time * 0.55 };
    const choose = (next: AccessScope) => {
        if (next === scope) return;
        setSelected(next);
        onScopeChange?.(next);
    };
    const [response, setResponse] = useState<AccessDecision>();
    const shouldFocus = useRef(false);
    useLayoutEffect(() => {
        if (!shouldFocus.current) return;
        shouldFocus.current = false;
        (
            group.current?.querySelector<HTMLButtonElement>(
                settled ? '[aria-label="Undo decision"]' : '[aria-checked="true"],button[data-deny]'
            ) ?? group.current
        )?.focus({ preventScroll: true });
    }, [settled]);
    const respond = (next: AccessDecision) => {
        setResponse(next);
        shouldFocus.current = true;
        if (controlled === undefined) setLocal(next);
        onDecision?.(next, scope);
    };
    return (
        <div
            ref={group}
            className={`box-border max-w-full rounded-[var(--ag-radius)] p-[6px] [font-family:inherit] leading-[1.4] tracking-[-0.015em] [color:var(--ag-ink)] [box-shadow:0_0_0_1px_light-dark(#0000000c,transparent),_0_2px_3px_#0000000a,_0_10px_24px_-10px_#00000030] [--ag-inner:max(4px,calc(var(--ag-radius)_-_6px))] [--ag-muted:color-mix(in_srgb,var(--ag-ink)_66%,transparent)] [--ag-raised:light-dark(#fff,#2c2c30)] [background:var(--ag-bg)] ${className}`}
            role="group"
            tabIndex={-1}
            aria-labelledby={titleId}
            style={
                {
                    "--ag-bg": surfaceColor,
                    "--ag-ink": color,
                    "--ag-folder": folderColor,
                    "--ag-radius": `${radius}px`,
                    width,
                    ...style,
                } as CSSProperties
            }>
            <div className="flex items-center gap-[12px] [padding:12px_12px_14px_9px]">
                <div
                    className="relative grid h-[50px] w-[50px] shrink-0 place-items-center [color:var(--ag-folder)]"
                    aria-hidden="true">
                    {icon ?? (
                        <motion.svg
                            width="50"
                            height="50"
                            viewBox="0 0 52 52"
                            initial={false}
                            animate={{ rotate: settled ? 0 : -5 }}
                            transition={spring}>
                            <path
                                fill="currentColor"
                                d="M4 13a5 5 0 015-5h10c4 0 4 5 8 5h16a5 5 0 015 5v21a5 5 0 01-5 5H9a5 5 0 01-5-5Z"
                            />
                            <path
                                fill="#000"
                                opacity=".16"
                                d="M4 13a5 5 0 015-5h10c4 0 4 5 8 5h16a5 5 0 015 5v21a5 5 0 01-5 5H9a5 5 0 01-5-5Z"
                            />
                            <motion.g
                                initial={false}
                                animate={{
                                    y: settled ? 2 : scope === "session" ? -5 : 0,
                                    rotate: settled ? 0 : scope === "session" ? 7 : -3,
                                }}
                                transition={spring}>
                                <rect x="8" y="16" width="36" height="24" rx="3" fill="#ffefc9" transform="rotate(-4 26 28)" />
                                <rect x="10" y="15" width="33" height="23" rx="3" fill="white" transform="rotate(5 26 27)" />
                                <path d="M15 19h12m-12 3h19" stroke="#cbcbd0" strokeLinecap="round" />
                            </motion.g>
                            <motion.path
                                initial={false}
                                animate={{ scaleY: settled ? 1.26 : scope === "session" ? 0.91 : 1 }}
                                transition={spring}
                                style={{ originY: 1 }}
                                fill="currentColor"
                                d="M3 25a4 4 0 014-4h13c4 0 4-3 8-3h17a4 4 0 014 4l-1.6 17a6 6 0 01-6 5H10.6a6 6 0 01-6-5Z"
                            />
                        </motion.svg>
                    )}
                    <AnimatePresence initial={false}>
                        {settled && (
                            <motion.span
                                className="absolute end-[-2px] bottom-[1px] grid h-[22px] w-[22px] place-items-center rounded-full [color:#fff] [box-shadow:0_0_0_3px_var(--ag-bg)]"
                                style={{ background: allowed ? "#149766" : "#df554e" }}
                                initial={{ scale: 0 }}
                                animate={{ scale: 1 }}
                                exit={{ scale: 0 }}
                                transition={spring}>
                                <HugeiconsIcon icon={allowed ? Tick02Icon : Cancel01Icon} size={14} strokeWidth={2.8} />
                            </motion.span>
                        )}
                    </AnimatePresence>
                </div>
                <div className="min-w-0 flex-1 [overflow-wrap:anywhere]" role="status" aria-atomic="true">
                    <motion.div
                        key={decision ?? "ask"}
                        initial={reduce || response !== decision ? false : { opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={fade}>
                        <div className="text-[15px] leading-[21px] font-[580] tracking-[-0.025em]" id={titleId}>
                            {settled ? (allowed ? "Access allowed" : "Access denied") : title}
                        </div>
                        <div className="mt-[3px] text-[13px] leading-[18px] [color:var(--ag-muted)]">
                            {settled
                                ? allowed
                                    ? scope === "once"
                                        ? "For this request only"
                                        : "Until this session ends"
                                    : "No access granted"
                                : description}
                        </div>
                    </motion.div>
                </div>
                {settled && reversible && (
                    <motion.button
                        type="button"
                        className="m-0 box-border flex h-[36px] w-[36px] min-w-0 shrink-0 cursor-pointer touch-manipulation items-center justify-center gap-[6px] rounded-[11px] border-0 p-0 [font-family:inherit] font-[520] tracking-[-0.015em] [color:var(--ag-ink)] [box-shadow:0_0_0_1px_light-dark(#00000010,transparent),_0_1px_2px_#0000000f,_0_2px_5px_-2px_#00000014] [-webkit-tap-highlight-color:transparent] [background:var(--ag-raised)] hover:[filter:brightness(1.09)] focus-visible:[outline:2px_solid_color-mix(in_srgb,currentColor_40%,transparent)] focus-visible:[outline-offset:1px] focus-visible:[outline-color:color-mix(in_srgb,var(--ag-ink)_45%,transparent)] motion-safe:[transition:filter_140ms_ease,_transform_150ms_ease,_color_180ms_ease] motion-safe:active:[transform:scale(.965)]"
                        aria-label="Undo decision"
                        onClick={() => respond(null)}
                        initial={{ opacity: 0, rotate: reduce ? 0 : 40 }}
                        animate={{ opacity: 1, rotate: 0 }}
                        transition={spring}>
                        <HugeiconsIcon icon={Undo02Icon} size={18} strokeWidth={1.9} aria-hidden="true" />
                    </motion.button>
                )}
            </div>
            <motion.div
                initial={false}
                animate={{ height: settled ? 0 : "auto", opacity: settled ? 0 : 1 }}
                transition={{ ...spring, opacity: fade }}
                className="overflow-hidden"
                inert={settled}>
                {showScope && (
                    <div
                        role="radiogroup"
                        aria-label="Access duration"
                        className="relative grid [grid-template-columns:repeat(2,minmax(0,1fr))] rounded-[var(--ag-inner)] p-[4px] [background:light-dark(#e9e9eb,#0e0e10)]">
                        <motion.div
                            className="absolute start-[4px] top-[4px] bottom-[4px] [width:calc(50%_-_4px)] [border-radius:max(3px,calc(var(--ag-inner)_-_4px))] [box-shadow:0_0_0_1px_light-dark(#00000010,transparent),_0_1px_2px_#0000000f,_0_2px_5px_-2px_#00000014] [background:var(--ag-raised)]"
                            aria-hidden="true"
                            initial={false}
                            animate={{ x: scope === "once" ? "0%" : "100%" }}
                            transition={spring}
                        />
                        {scopes.map((option) => (
                            <button
                                type="button"
                                key={option}
                                role="radio"
                                className="relative m-0 box-border flex h-[36px] min-w-0 cursor-pointer touch-manipulation items-center justify-center gap-[6px] [border-radius:max(3px,calc(var(--ag-inner)_-_4px))] border-0 bg-transparent p-0 [font-family:inherit] text-[13px] font-[520] tracking-[-0.015em] [color:var(--ag-muted)] [-webkit-tap-highlight-color:transparent] hover:[color:var(--ag-ink)] hover:[filter:brightness(1.09)] focus-visible:[outline:2px_solid_color-mix(in_srgb,currentColor_40%,transparent)] focus-visible:[outline-offset:1px] focus-visible:[outline-color:color-mix(in_srgb,var(--ag-ink)_45%,transparent)] aria-checked:[color:var(--ag-ink)] motion-safe:[transition:filter_140ms_ease,_transform_150ms_ease,_color_180ms_ease] motion-safe:active:[transform:scale(.965)]"
                                data-scope={option}
                                aria-checked={scope === option}
                                tabIndex={scope === option ? 0 : -1}
                                onClick={() => choose(option)}
                                onKeyDown={(e) => {
                                    if (!["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key))
                                        return;
                                    e.preventDefault();
                                    const next =
                                        e.key === "Home"
                                            ? "once"
                                            : e.key === "End"
                                              ? "session"
                                              : scope === "once"
                                                ? "session"
                                                : "once";
                                    choose(next);
                                    group.current?.querySelector<HTMLButtonElement>(`[data-scope="${next}"]`)?.focus();
                                }}>
                                <HugeiconsIcon
                                    icon={option === "once" ? Clock01Icon : Chat01Icon}
                                    size={16}
                                    strokeWidth={1.8}
                                    aria-hidden="true"
                                />
                                {labels[option]}
                            </button>
                        ))}
                    </div>
                )}
                <div className="grid [grid-template-columns:repeat(2,minmax(0,1fr))] gap-[6px] pt-[6px]">
                    <button
                        type="button"
                        data-deny=""
                        className="m-0 box-border flex h-[42px] min-w-0 cursor-pointer touch-manipulation items-center justify-center gap-[6px] rounded-[var(--ag-inner)] border-0 p-0 [font-family:inherit] text-[14px] font-[520] tracking-[-0.015em] [color:var(--ag-ink)] [box-shadow:0_0_0_1px_light-dark(#00000010,transparent),_0_1px_2px_#0000000f,_0_2px_5px_-2px_#00000014] [-webkit-tap-highlight-color:transparent] [background:var(--ag-raised)] hover:[filter:brightness(1.09)] focus-visible:[outline:2px_solid_color-mix(in_srgb,currentColor_40%,transparent)] focus-visible:[outline-offset:-4px] focus-visible:[outline-offset:1px] focus-visible:[outline-color:color-mix(in_srgb,var(--ag-ink)_45%,transparent)] motion-safe:[transition:filter_140ms_ease,_transform_150ms_ease,_color_180ms_ease] motion-safe:active:[transform:scale(.965)]"
                        onClick={() => respond("deny")}>
                        Deny
                    </button>
                    <button
                        type="button"
                        className="m-0 box-border flex h-[42px] min-w-0 cursor-pointer touch-manipulation items-center justify-center gap-[6px] rounded-[var(--ag-inner)] border-0 p-0 [font-family:inherit] text-[14px] font-[520] tracking-[-0.015em] [color:var(--ag-bg)] [-webkit-tap-highlight-color:transparent] [background:var(--ag-ink)] hover:[filter:brightness(1.09)] focus-visible:[outline:2px_solid_color-mix(in_srgb,currentColor_40%,transparent)] focus-visible:[outline-offset:-4px] focus-visible:[outline-offset:1px] focus-visible:[outline-color:color-mix(in_srgb,var(--ag-ink)_45%,transparent)] focus-visible:[outline-color:var(--ag-bg)] motion-safe:[transition:filter_140ms_ease,_transform_150ms_ease,_color_180ms_ease] motion-safe:active:[transform:scale(.965)]"
                        onClick={() => respond("allow")}>
                        Allow
                    </button>
                </div>
            </motion.div>
        </div>
    );
}
