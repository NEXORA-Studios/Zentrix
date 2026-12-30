"use client";
import { useState, useId, useRef, useEffect, type CSSProperties, type ReactNode } from "react";
import { motion, useReducedMotion, AnimatePresence } from "motion/react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown01Icon, ArrowLeft01Icon, ArrowRight01Icon, ArrowUpRight01Icon, ReactIcon } from "@hugeicons/core-free-icons";

export interface Citation {
    title: string;
    href: string;
    publisher: string;
    excerpt?: string;
    icon?: ReactNode;
    color?: string;
}
export interface SourceStackProps {
    sources?: readonly Citation[];
    defaultOpen?: boolean;
    defaultIndex?: number;
    onOpenChange?: (open: boolean) => void;
    onSourceChange?: (index: number, source: Citation) => void;
    label?: string;
    showExcerpt?: boolean;
    newTab?: boolean;
    iconSize?: number;
    overlap?: number;
    width?: number;
    radius?: number;
    duration?: number;
    surfaceColor?: string;
    color?: string;
    className?: string;
    style?: CSSProperties;
}

const examples: Citation[] = [
    {
        publisher: "React",
        title: "Synchronizing with Effects",
        href: "https://react.dev/learn/synchronizing-with-effects",
        excerpt: "Connect a component to an external system and clean up when its dependencies change.",
        color: "#193747",
        icon: <HugeiconsIcon icon={ReactIcon} size="72%" color="#61dafb" strokeWidth={1.75} aria-hidden="true" />,
    },
    {
        publisher: "MDN",
        title: "Window.requestAnimationFrame()",
        href: "https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame",
        excerpt: "Schedule a callback before the next repaint and use its timestamp to drive an animation.",
        color: "#326bf4",
        icon: (
            <svg width="66%" viewBox="0 0 24 20" fill="none" stroke="white" strokeWidth="2.4" aria-hidden="true">
                <path d="M1 17 7 3v14l6-14v14m2 0h8" />
            </svg>
        ),
    },
    {
        publisher: "Motion",
        title: "Layout animations in React",
        href: "https://motion.dev/docs/react-layout-animations",
        excerpt: "Animate changes in size and position, including transitions between shared elements.",
        color: "#fff313",
        icon: (
            <svg width="76%" viewBox="0 0 30 18" fill="#171719" aria-hidden="true">
                <path d="M0 16 8 2h7L7 16Zm10 0 8-14h7l-8 14Z" />
                <circle cx="25" cy="12" r="4" />
            </svg>
        ),
    },
];

export default function SourceStack({
    sources = examples,
    defaultOpen = false,
    defaultIndex = 0,
    onOpenChange,
    onSourceChange,
    label = "Sources",
    showExcerpt = true,
    newTab = true,
    iconSize = 30,
    overlap = 9,
    width = 332,
    radius = 22,
    duration = 340,
    surfaceColor = "light-dark(#f5f5f6, #19191b)",
    color = "light-dark(#18181b, #fafafa)",
    className = "",
    style,
}: SourceStackProps = {}) {
    const [expanded, setExpanded] = useState(defaultOpen);
    const [active, setActive] = useState(defaultIndex);
    const [direction, setDirection] = useState(1);
    const ref = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const id = useId();
    const count = sources.length;
    const index = Math.max(0, Math.min(active, count - 1));
    const selected = sources[index];
    const open = expanded && count > 0;
    const limit = Math.min(3, count);
    const first = Math.max(0, Math.min(index - 1, count - limit));
    const size = Math.max(22, Math.min(iconSize, 40));
    const step = size - Math.min(size * 0.6, Math.max(0, overlap));
    const reduce = useReducedMotion();
    const time = reduce ? 0 : Math.max(duration, 0) / 1000;
    const spring = time ? { type: "spring" as const, duration: time, bounce: 0 } : { duration: 0 };
    const fade = { duration: time * 0.55 };
    const toggle = (next: boolean) => {
        setExpanded(next);
        onOpenChange?.(next);
    };
    const select = (next: number, dir: number, focus = false) => {
        const target = (count + next) % count;
        if (target === index) return;
        setDirection(dir);
        setActive(target);
        onSourceChange?.(target, sources[target]);
        if (focus)
            requestAnimationFrame(() =>
                ref.current?.querySelector<HTMLButtonElement>(`[data-source="${target}"]`)?.focus({ preventScroll: true })
            );
    };
    useEffect(() => {
        if (!open) return;
        const node = ref.current;
        if (!node) return;
        const outside = (e: PointerEvent) => {
            if (!node.contains(e.target as Node)) {
                setExpanded(false);
                onOpenChange?.(false);
            }
        };
        const doc = node.ownerDocument;
        doc.addEventListener("pointerdown", outside);
        return () => doc.removeEventListener("pointerdown", outside);
    }, [open, onOpenChange]);

    if (!selected) return null;
    const closedWidth = size + step * (limit - 1);
    const href = /^(?:https?:\/\/|\/(?!\/)|#|\.\.?\/)/i.test(selected.href.trim()) ? selected.href : undefined;
    return (
        <div
            ref={ref}
            className={`[container-type:inline-size] flex max-w-full justify-center [font-family:inherit] text-[14px] leading-[1.4] tracking-[-.015em] [color:var(--ss-ink)] [--ss-inner:max(4px,calc(var(--ss-radius)_-_6px))] [--ss-muted:color-mix(in_srgb,var(--ss-ink)_68%,transparent)] ${className}`}
            onKeyDown={(e) => {
                if (e.key === "Escape" && open) {
                    e.preventDefault();
                    toggle(false);
                    trigger.current?.focus();
                    return;
                }
                if (!open || !["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
                e.preventDefault();
                const dir = e.key === "ArrowRight" || e.key === "End" ? 1 : -1;
                select(
                    e.key === "Home" ? 0 : e.key === "End" ? count - 1 : index + dir,
                    dir,
                    (e.target as HTMLElement).hasAttribute("data-source")
                );
            }}
            style={
                {
                    "--ss-bg": surfaceColor,
                    "--ss-ink": color,
                    "--ss-size": `${size}px`,
                    "--ss-radius": `${radius}px`,
                    width,
                    ...style,
                } as CSSProperties
            }>
            <motion.div
                className="box-border max-w-full overflow-hidden p-[6px] [box-shadow:0_0_0_1px_light-dark(#0000000c,transparent),_0_2px_3px_#0000000a,_0_10px_24px_-10px_#00000030] [background:var(--ss-bg)]"
                initial={false}
                animate={{
                    width: open ? "calc(100% + 0px)" : `calc(0% + ${closedWidth + 138}px)`,
                    borderRadius: open ? radius : Math.min(radius, (size + 20) / 2),
                }}
                transition={spring}>
                <div className="relative flex [height:calc(var(--ss-size)_+_10px)] items-center">
                    <button
                        type="button"
                        ref={trigger}
                        className="absolute inset-0 m-0 box-border flex cursor-pointer touch-manipulation items-center justify-between gap-[4px] rounded-[var(--ss-inner)] border-0 bg-transparent p-0 pe-[2px] [font-family:inherit] text-[14px] font-[540] tracking-[-.015em] [color:inherit] [-webkit-tap-highlight-color:transparent] focus-visible:[outline:2px_solid_color-mix(in_srgb,currentColor_40%,transparent)] focus-visible:[outline-offset:1px]"
                        aria-expanded={open}
                        aria-controls={id}
                        aria-label={open ? "Collapse sources" : `${count} ${label}`}
                        onClick={() => toggle(!open)}>
                        <motion.span
                            className="overflow-hidden text-ellipsis whitespace-nowrap"
                            aria-hidden="true"
                            style={{ paddingLeft: closedWidth + 12 }}
                            initial={false}
                            animate={{ opacity: open ? 0 : 1, x: open ? 10 : 0 }}
                            transition={{ duration: time * 0.28, delay: open ? 0 : time * 0.32 }}>
                            {count} {label}
                        </motion.span>
                        <motion.span
                            className="grid h-[32px] w-[32px] shrink-0 place-items-center rounded-[10px] [color:var(--ss-muted)] hover:[background:color-mix(in_srgb,var(--ss-ink)_7%,transparent)] motion-safe:[transition:background_160ms_ease]"
                            initial={false}
                            animate={{ rotate: open ? 180 : 0 }}
                            transition={spring}>
                            <HugeiconsIcon icon={ArrowDown01Icon} size={17} strokeWidth={1.9} aria-hidden="true" />
                        </motion.span>
                    </button>
                    {sources.slice(first, first + limit).map((source, i) => {
                        const n = first + i;
                        const chosen = n === index;
                        return (
                            <motion.button
                                type="button"
                                key={source.href + n}
                                className="absolute start-[5px] m-0 box-border flex [height:var(--ss-size)] [width:var(--ss-size)] cursor-pointer touch-manipulation items-center justify-center rounded-full border-0 bg-transparent p-0 [font-family:inherit] [color:inherit] [-webkit-tap-highlight-color:transparent] focus-visible:[outline:2px_solid_color-mix(in_srgb,currentColor_40%,transparent)] focus-visible:[outline-offset:1px]"
                                data-source={n}
                                aria-label={source.publisher}
                                aria-hidden={!open}
                                disabled={!open}
                                tabIndex={chosen && open ? 0 : -1}
                                aria-pressed={chosen}
                                style={{ zIndex: limit - i, pointerEvents: open ? "auto" : "none" }}
                                initial={false}
                                animate={{
                                    x: i * (open ? size + 8 : step),
                                    scale: open && !chosen ? 0.9 : 1,
                                    opacity: open && !chosen ? 0.65 : 1,
                                }}
                                whileHover={!reduce && open ? { scale: 1.04, opacity: 1 } : undefined}
                                whileTap={reduce ? undefined : { scale: 0.92 }}
                                transition={spring}
                                onClick={() => select(n, Math.sign(n - index))}>
                                <span
                                    className="grid h-full w-full place-items-center overflow-hidden rounded-full text-[14px] font-[620] [color:#fff] [box-shadow:0_0_0_2.5px_var(--ss-bg)]"
                                    style={{ background: source.color ?? "#52525b" }}
                                    aria-hidden="true">
                                    {source.icon ?? source.publisher.slice(0, 1).toUpperCase()}
                                </span>
                                <motion.span
                                    className="absolute bottom-[-6px] h-[2px] w-[12px] rounded-[2px] [background:var(--ss-ink)]"
                                    aria-hidden="true"
                                    initial={false}
                                    animate={{ scaleX: open && chosen ? 1 : 0 }}
                                    transition={spring}
                                />
                            </motion.button>
                        );
                    })}
                    <motion.div
                        className="absolute end-[38px] flex items-center gap-[2px]"
                        aria-hidden={!open || count === 1}
                        initial={false}
                        inert={!open || count === 1}
                        animate={{ opacity: open && count > 1 ? 1 : 0, x: open ? 0 : 10 }}
                        transition={{ duration: time * 0.32, delay: open ? time * 0.26 : 0 }}>
                        <button
                            type="button"
                            className="m-0 box-border flex h-[32px] w-[32px] cursor-pointer touch-manipulation items-center justify-center rounded-[10px] border-0 bg-transparent p-0 [font-family:inherit] [color:inherit] [-webkit-tap-highlight-color:transparent] hover:[background:color-mix(in_srgb,var(--ss-ink)_7%,transparent)] focus-visible:[outline:2px_solid_color-mix(in_srgb,currentColor_40%,transparent)] focus-visible:[outline-offset:1px] motion-safe:[transition:background_160ms_ease,_transform_140ms_ease] motion-safe:active:[transform:scale(.94)]"
                            aria-label="Previous source"
                            onClick={() => select(index - 1, -1)}>
                            <HugeiconsIcon icon={ArrowLeft01Icon} size={17} strokeWidth={1.9} aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            className="m-0 box-border flex h-[32px] w-[32px] cursor-pointer touch-manipulation items-center justify-center rounded-[10px] border-0 bg-transparent p-0 [font-family:inherit] [color:inherit] [-webkit-tap-highlight-color:transparent] hover:[background:color-mix(in_srgb,var(--ss-ink)_7%,transparent)] focus-visible:[outline:2px_solid_color-mix(in_srgb,currentColor_40%,transparent)] focus-visible:[outline-offset:1px] motion-safe:[transition:background_160ms_ease,_transform_140ms_ease] motion-safe:active:[transform:scale(.94)]"
                            aria-label="Next source"
                            onClick={() => select(index + 1, 1)}>
                            <HugeiconsIcon icon={ArrowRight01Icon} size={17} strokeWidth={1.9} aria-hidden="true" />
                        </button>
                    </motion.div>
                </div>
                <motion.div
                    id={id}
                    className="grid [grid-template-columns:minmax(0,1fr)] overflow-hidden"
                    aria-hidden={!open}
                    initial={false}
                    animate={{ gridTemplateRows: open ? "1fr" : "0fr", opacity: open ? 1 : 0 }}
                    transition={{ ...spring, opacity: fade }}
                    inert={!open}>
                    <div className="min-h-[0] overflow-hidden">
                        <div className="relative mt-[8px] box-border grid [width:calc(100cqw_-_12px)] overflow-hidden rounded-[var(--ss-inner)] [box-shadow:inset_0_0_0_1px_light-dark(#0000000a,transparent)] [background:light-dark(#fff,#101012)]">
                            <a
                                className="relative box-border flex w-full min-w-0 flex-col [border-radius:inherit] [overflow-wrap:anywhere] [color:inherit] no-underline focus-visible:[outline:2px_solid_color-mix(in_srgb,currentColor_40%,transparent)] focus-visible:[outline-offset:-3px] focus-visible:[outline-offset:1px]"
                                href={href}
                                target={newTab ? "_blank" : undefined}
                                rel={newTab ? "noopener noreferrer" : undefined}
                                aria-live="polite">
                                <AnimatePresence mode="popLayout" initial={false} custom={direction}>
                                    <motion.span
                                        key={index}
                                        className="box-border flex flex-col [padding:14px_15px_16px]"
                                        custom={direction}
                                        initial={{ opacity: 0, x: reduce ? 0 : direction * 26 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit="leave"
                                        variants={{
                                            leave: (dir: number) => ({
                                                opacity: 0,
                                                x: reduce ? 0 : -dir * 22,
                                                pointerEvents: "none",
                                                transition: { duration: time * 0.36 },
                                            }),
                                        }}
                                        transition={{ ...spring, opacity: fade }}>
                                        <span className="flex items-center justify-between gap-[10px] text-[12px] leading-[17px] font-[500] [color:var(--ss-muted)] tabular-nums">
                                            <span>{selected.publisher}</span>
                                            <span>
                                                {index + 1} / {count}
                                            </span>
                                        </span>
                                        <span className="mt-[7px] flex items-start justify-between gap-[10px] text-[15px] leading-[21px] font-[570] tracking-[-.025em]">
                                            {selected.title}
                                            <span className="grid h-[20px] w-[18px] shrink-0 place-items-center">
                                                <HugeiconsIcon
                                                    icon={ArrowUpRight01Icon}
                                                    size={17}
                                                    strokeWidth={1.9}
                                                    aria-hidden="true"
                                                />
                                            </span>
                                        </span>
                                        {showExcerpt && selected.excerpt && (
                                            <span className="mt-[6px] text-[13px] leading-[19px] [color:var(--ss-muted)]">
                                                {selected.excerpt}
                                            </span>
                                        )}
                                    </motion.span>
                                </AnimatePresence>
                            </a>
                        </div>
                    </div>
                </motion.div>
            </motion.div>
        </div>
    );
}
