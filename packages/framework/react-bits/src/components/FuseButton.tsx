"use client";

import React, {
    useEffect,
    useEffectEvent,
    useLayoutEffect,
    useId,
    useRef,
    useState,
    type CSSProperties,
    type ReactNode,
} from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Archive02Icon, Tick02Icon, Undo02Icon } from "@hugeicons/core-free-icons";

export type FusePosition = "timer" | "outline" | "bottom" | "top";
export type FuseCommitOn = "press" | "fuseEnd";
export type FuseSettle = "reset" | "stay";
export type FusePhase = "idle" | "armed" | "settled";
export type FuseSize = "sm" | "md" | "lg";

export interface FuseButtonProps {
    label?: string;
    undoLabel?: string;
    doneLabel?: string;
    icon?: ReactNode;
    color?: string;
    background?: string;
    fuseColor?: string;
    size?: FuseSize;
    radius?: number;
    undoWindow?: number;
    fuse?: FusePosition;
    fuseThickness?: number;
    crossfadeMs?: number;
    commitOn?: FuseCommitOn;
    pauseOnHover?: boolean;
    settle?: FuseSettle;
    disabled?: boolean;
    onCommit?: (reason: FuseCommitOn) => void;
    onUndo?: () => void;
    onFuseEnd?: () => void;
    onPhaseChange?: (phase: FusePhase) => void;
    className?: string;
    type?: "button" | "submit" | "reset";
}

interface Latest {
    onCommit?: (reason: FuseCommitOn) => void;
    onUndo?: () => void;
    onFuseEnd?: () => void;
    onPhaseChange?: (phase: FusePhase) => void;
    commitOn: FuseCommitOn;
    settle: FuseSettle;
}

const LINE: Keyframe[] = [{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }];
const OUTLINE: Keyframe[] = [{ strokeDashoffset: 0 }, { strokeDashoffset: -1 }];
const SIZES: Record<FuseSize, { height: number; font: number; icon: number; px: number }> = {
    sm: { height: 36, font: 13, icon: 14, px: 16 },
    md: { height: 44, font: 14, icon: 15, px: 20 },
    lg: { height: 52, font: 15, icon: 17, px: 24 },
};

const FuseButton: React.FC<FuseButtonProps> = ({
    label = "Archive",
    undoLabel = "Undo",
    doneLabel = "Archived",
    icon,
    color = "#f5f5f5",
    background = "#202022",
    fuseColor = "#f5f5f5",
    size = "md",
    radius = 13,
    undoWindow = 4000,
    fuse = "timer",
    fuseThickness = 1.5,
    crossfadeMs = 200,
    commitOn = "press",
    pauseOnHover = true,
    settle = "reset",
    disabled = false,
    onCommit,
    onUndo,
    onFuseEnd,
    onPhaseChange,
    className = "",
    type = "button",
}) => {
    const [phase, setPhase] = useState<FusePhase>("idle");
    const [instant, setInstant] = useState(false);
    const rootRef = useRef<HTMLSpanElement>(null);
    const idleRef = useRef<HTMLButtonElement>(null);
    const undoRef = useRef<HTMLButtonElement>(null);
    const lineRef = useRef<HTMLElement>(null);
    const timerRef = useRef<SVGCircleElement>(null);
    const rimRef = useRef<SVGRectElement>(null);
    const anim = useRef<Animation | null>(null);
    const pause = useRef({ hover: false, hidden: false, canHoverPause: false });
    const lastInput = useRef<"pointer" | "keyboard">("pointer");
    const [armedWindow, setArmedWindow] = useState(undoWindow);
    const [seconds, setSeconds] = useState(Math.ceil(undoWindow / 1000));
    const latest = useRef<Latest>({ commitOn, settle });
    useLayoutEffect(() => {
        latest.current = { onCommit, onUndo, onFuseEnd, onPhaseChange, commitOn, settle };
    });
    const statusId = useId();
    const preset = SIZES[size] || SIZES.md;

    const go = (next: FusePhase) => {
        setInstant(lastInput.current === "keyboard");
        setPhase(next);
        latest.current.onPhaseChange?.(next);
    };

    const syncPlayState = () => {
        const a = anim.current;
        if (!a) return;
        const { hover, hidden } = pause.current;
        if (hover || hidden) {
            if (a.playState === "running") a.pause();
        } else if (a.playState === "paused") {
            a.play();
        }
    };

    const light = (duration: number, from = 0) => {
        const el = fuse === "timer" ? timerRef.current : fuse === "outline" ? rimRef.current : lineRef.current;
        if (!el) return;
        anim.current?.cancel();
        const a = el.animate(fuse === "outline" || fuse === "timer" ? OUTLINE : LINE, {
            duration,
            easing: "linear",
            fill: "forwards",
        });
        if (from) a.currentTime = from;
        a.onfinish = () => {
            if (anim.current !== a) return;
            const l = latest.current;
            l.onFuseEnd?.();
            if (l.commitOn === "fuseEnd") l.onCommit?.("fuseEnd");
            lastInput.current = "pointer";
            go(l.settle === "stay" ? "settled" : "idle");
        };
        anim.current = a;
        syncPlayState();
    };

    const arm = () => {
        if (disabled || phase !== "idle") return;
        setArmedWindow(undoWindow);
        setSeconds(Math.ceil(undoWindow / 1000));
        pause.current.canHoverPause = false;
        pause.current.hover = false;
        light(undoWindow);
        if (commitOn === "press") onCommit?.("press");
        go("armed");
    };

    const undo = () => {
        if (phase !== "armed") return;
        const a = anim.current;
        if (a) {
            a.onfinish = null;
            a.pause();
        }
        onUndo?.();
        go("idle");
    };

    useEffect(() => {
        if (phase !== "armed" || fuse !== "timer") return;
        const interval = window.setInterval(() => {
            const elapsed = Number(anim.current?.currentTime ?? 0);
            setSeconds(Math.max(1, Math.ceil((armedWindow - elapsed) / 1000)));
        }, 100);
        return () => window.clearInterval(interval);
    }, [phase, fuse, armedWindow]);

    useEffect(() => {
        const inside = rootRef.current?.contains(document.activeElement);
        if (phase === "armed") undoRef.current?.focus({ preventScroll: true });
        else if (inside) (phase === "idle" ? idleRef.current : rootRef.current)?.focus({ preventScroll: true });
    }, [phase]);

    useEffect(() => {
        const onVisibility = () => {
            pause.current.hidden = document.hidden;
            syncPlayState();
        };
        document.addEventListener("visibilitychange", onVisibility);
        return () => {
            document.removeEventListener("visibilitychange", onVisibility);
            anim.current?.cancel();
        };
    }, []);

    const transferFuse = useEffectEvent(() => {
        const a = anim.current;
        if (!a || phase !== "armed") return;
        light(armedWindow, Number(a.currentTime) || 0);
    });
    useEffect(() => {
        transferFuse();
    }, [fuse]);

    useEffect(() => {
        if (pauseOnHover) return;
        pause.current.hover = false;
        syncPlayState();
    }, [pauseOnHover]);

    const handlePointerDown = (e: React.PointerEvent<HTMLSpanElement>) => {
        lastInput.current = "pointer";
        const pressable = phase === "armed" || (phase === "idle" && !disabled);
        if (e.button === 0 && pressable && rootRef.current) rootRef.current.dataset.pressed = "";
    };
    const release = () => {
        if (rootRef.current) delete rootRef.current.dataset.pressed;
    };
    const handlePointerEnter = (e: React.PointerEvent<HTMLSpanElement>) => {
        if (pauseOnHover && e.pointerType === "mouse" && pause.current.canHoverPause) {
            pause.current.hover = true;
            syncPlayState();
        }
    };
    const handlePointerLeave = (e: React.PointerEvent<HTMLSpanElement>) => {
        release();
        if (e.pointerType !== "mouse") return;
        pause.current.canHoverPause = true;
        pause.current.hover = false;
        syncPlayState();
    };
    const handleKeyDown = (e: React.KeyboardEvent<HTMLSpanElement>) => {
        if (e.key === "Enter" || e.key === " ") lastInput.current = "keyboard";
        if (e.key === "Escape" && phase === "armed") {
            e.preventDefault();
            lastInput.current = "keyboard";
            undo();
        }
    };

    const actionIcon = icon ?? <HugeiconsIcon icon={Archive02Icon} size={preset.icon} strokeWidth={1.8} />;
    const line = (
        <i
            ref={lineRef}
            className="origin-start pointer-events-none absolute inset-x-0 bottom-0 h-[var(--fb-fuse-h)] [box-shadow:0_0_6px_color-mix(in_srgb,var(--fb-fuse)_55%,transparent)] [background:var(--fb-fuse)] group-data-[fuse=top]:top-0 group-data-[fuse=top]:bottom-auto forced-colors:[background:Highlight]"
            aria-hidden="true"
        />
    );

    return (
        <span
            ref={rootRef}
            tabIndex={-1}
            className={`group relative isolate inline-grid h-[var(--fb-h)] touch-manipulation grid-cols-[minmax(0,1fr)] overflow-hidden rounded-[var(--fb-radius)] [font-family:inherit] [font-size:var(--fb-fs)] leading-none font-medium tracking-[-0.015em] [color:var(--fb-ink)] [box-shadow:inset_0_1px_0_light-dark(#ffffff17,transparent),inset_0_0_0_1px_light-dark(color-mix(in_srgb,var(--fb-ink)_7%,transparent),transparent),0_2px_3px_#0000000a] outline-none select-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] [background:var(--fb-bg)] [transition:transform_160ms_var(--fb-ease-out)] has-[:focus-visible]:outline-1 has-[:focus-visible]:outline-offset-[3px] has-[:focus-visible]:[outline-color:color-mix(in_srgb,var(--fb-ink)_42%,transparent)] has-[:focus-visible]:outline-solid data-[phase=idle]:has-[.fb-idle:disabled]:opacity-[0.55] data-[pressed]:[transform:scale(var(--fb-press))] motion-reduce:data-[pressed]:[transform:none] contrast-more:[box-shadow:inset_0_0_0_1px_color-mix(in_srgb,var(--fb-ink)_40%,transparent)] ${className}`}
            data-phase={phase}
            data-fuse={fuse}
            data-instant={instant ? "" : undefined}
            aria-disabled={phase === "settled" || undefined}
            style={
                {
                    "--fb-ink": color,
                    "--fb-bg": background,
                    "--fb-fuse": fuseColor,
                    "--fb-fuse-h": `${fuseThickness}px`,
                    "--fb-radius": `${radius}px`,
                    "--fb-fade": `${crossfadeMs}ms`,
                    "--fb-h": `${preset.height}px`,
                    "--fb-fs": `${preset.font}px`,
                    "--fb-icon": `${preset.icon}px`,
                    "--fb-px": `${preset.px}px`,
                    "--fb-press": 0.97,
                    "--fb-ease-out": "cubic-bezier(0.23, 1, 0.32, 1)",
                } as CSSProperties
            }
            onPointerDown={handlePointerDown}
            onPointerUp={release}
            onPointerCancel={release}
            onPointerEnter={handlePointerEnter}
            onPointerLeave={handlePointerLeave}
            onKeyDown={handleKeyDown}>
            <button
                ref={idleRef}
                type={type}
                className="fb-idle invisible relative m-0 inline-flex h-full w-full min-w-0 cursor-pointer items-center justify-center gap-2 border-0 bg-transparent px-[var(--fb-px)] [letter-spacing:inherit] whitespace-nowrap [color:inherit] opacity-0 [filter:blur(2px)] [font:inherit] [grid-area:1/1] [transition:opacity_var(--fb-fade)_ease,filter_var(--fb-fade)_ease,visibility_0s_linear_var(--fb-fade),background-color_160ms_ease] group-data-[instant]:[transition-duration:0s] group-data-[phase=idle]:visible group-data-[phase=idle]:opacity-100 group-data-[phase=idle]:[filter:blur(0)] group-data-[phase=idle]:[transition-delay:0s] focus-visible:outline-none disabled:cursor-default motion-reduce:[filter:none] motion-reduce:[transition:opacity_var(--fb-fade)_ease,visibility_0s_linear_var(--fb-fade)] [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:[background:color-mix(in_srgb,var(--fb-ink)_7%,transparent)]"
                disabled={disabled}
                inert={phase !== "idle"}
                onClick={arm}>
                <span
                    className="inline-flex h-[var(--fb-icon)] w-[var(--fb-icon)] [&>svg]:h-full [&>svg]:w-full"
                    aria-hidden="true">
                    {actionIcon}
                </span>
                {label}
            </button>
            <button
                ref={undoRef}
                type="button"
                className="invisible relative m-0 inline-flex h-full w-full min-w-0 cursor-pointer items-center justify-center gap-2 border-0 bg-transparent px-[var(--fb-px)] [letter-spacing:inherit] whitespace-nowrap [color:inherit] opacity-0 [filter:blur(2px)] [font:inherit] [grid-area:1/1] [transition:opacity_var(--fb-fade)_ease,filter_var(--fb-fade)_ease,visibility_0s_linear_var(--fb-fade),background-color_160ms_ease] group-data-[instant]:[transition-duration:0s] group-data-[phase=armed]:visible group-data-[phase=armed]:opacity-100 group-data-[phase=armed]:[filter:blur(0)] group-data-[phase=armed]:[transition-delay:0s] focus-visible:outline-none motion-reduce:[filter:none] motion-reduce:[transition:opacity_var(--fb-fade)_ease,visibility_0s_linear_var(--fb-fade)] [@media(hover:hover)_and_(pointer:fine)]:hover:[background:color-mix(in_srgb,var(--fb-ink)_7%,transparent)]"
                aria-describedby={statusId}
                aria-keyshortcuts="Escape"
                inert={phase !== "armed"}
                onClick={undo}>
                {fuse === "timer" ? (
                    <span
                        aria-hidden="true"
                        className="relative inline-grid aspect-square [width:calc(var(--fb-icon)+7px)] shrink-0 place-items-center rounded-full text-[0.76em] leading-none font-semibold tabular-nums">
                        <svg
                            className="absolute inset-0 h-full w-full -rotate-90"
                            viewBox="0 0 24 24"
                            fill="none"
                            strokeWidth={fuseThickness}>
                            <circle cx="12" cy="12" r="10" stroke="currentColor" opacity=".16" />
                            <circle
                                ref={timerRef}
                                cx="12"
                                cy="12"
                                r="10"
                                pathLength="1"
                                stroke="var(--fb-fuse)"
                                strokeLinecap="round"
                                strokeDasharray="1"
                            />
                        </svg>
                        <span
                            key={seconds}
                            className="motion-safe:[transition:opacity_140ms_ease,translate_180ms_cubic-bezier(0.23,1,0.32,1)] motion-safe:starting:translate-y-0.5 motion-safe:starting:opacity-0">
                            {seconds}
                        </span>
                    </span>
                ) : (
                    <span
                        className="inline-flex h-[var(--fb-icon)] w-[var(--fb-icon)] [transform:rotate(-70deg)] [transition:transform_var(--fb-fade)_var(--fb-ease-out)] group-data-[phase=armed]:[transform:rotate(0deg)] motion-reduce:[transform:none] motion-reduce:transition-none [&>svg]:h-full [&>svg]:w-full"
                        aria-hidden="true">
                        <HugeiconsIcon icon={Undo02Icon} size={preset.icon} strokeWidth={2} />
                    </span>
                )}
                {undoLabel}
                {fuse === "top" || fuse === "bottom" ? line : null}
            </button>
            <span
                className="invisible relative m-0 inline-flex h-full w-full min-w-0 cursor-default cursor-pointer items-center justify-center gap-2 border-0 bg-transparent px-[var(--fb-px)] [letter-spacing:inherit] whitespace-nowrap [color:inherit] opacity-0 [filter:blur(2px)] [font:inherit] [grid-area:1/1] [transition:opacity_var(--fb-fade)_ease,filter_var(--fb-fade)_ease,visibility_0s_linear_var(--fb-fade),background-color_160ms_ease] group-data-[instant]:[transition-duration:0s] group-data-[phase=settled]:visible group-data-[phase=settled]:opacity-100 group-data-[phase=settled]:[filter:blur(0)] group-data-[phase=settled]:[transition-delay:0s] motion-reduce:[filter:none] motion-reduce:[transition:opacity_var(--fb-fade)_ease,visibility_0s_linear_var(--fb-fade)]"
                inert={phase !== "settled"}>
                <span
                    className="inline-flex h-[var(--fb-icon)] w-[var(--fb-icon)] [&>svg]:h-full [&>svg]:w-full"
                    aria-hidden="true">
                    <HugeiconsIcon icon={Tick02Icon} size={preset.icon} strokeWidth={2.2} />
                </span>
                {doneLabel}
            </span>
            {fuse === "outline" ? (
                <svg
                    className="pointer-events-none absolute inset-0 h-full w-full overflow-visible opacity-0 [filter:drop-shadow(0_0_3px_color-mix(in_srgb,var(--fb-fuse)_60%,transparent))] [transition:opacity_var(--fb-fade)_ease] group-data-[instant]:[transition-duration:0s] group-data-[phase=armed]:opacity-100"
                    aria-hidden="true">
                    <rect
                        ref={rimRef}
                        pathLength="1"
                        className="[height:calc(100%-var(--fb-fuse-h))] [width:calc(100%-var(--fb-fuse-h))] fill-none [stroke:var(--fb-fuse)] [stroke-width:var(--fb-fuse-h)] [rx:max(0px,calc(var(--fb-radius)-var(--fb-fuse-h)/2))] [stroke-dasharray:1] [stroke-linecap:round] [x:calc(var(--fb-fuse-h)/2)] [y:calc(var(--fb-fuse-h)/2)] forced-colors:[stroke:Highlight]"
                    />
                </svg>
            ) : null}
            <span className="sr-only" id={statusId} role="status" aria-live="polite">
                {phase === "idle"
                    ? ""
                    : phase === "armed"
                      ? "Press Escape to undo within " + armedWindow / 1000 + " seconds."
                      : doneLabel}
            </span>
        </span>
    );
};

export default FuseButton;
