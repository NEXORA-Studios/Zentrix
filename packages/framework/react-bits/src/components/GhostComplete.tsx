"use client";
import { useId, useRef, useState, useEffect, useLayoutEffect, type CSSProperties } from "react";
import { motion, useReducedMotion } from "motion/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
    ArrowRight02Icon,
    ArrowTurnBackwardIcon,
    ReplyIcon,
    Tick02Icon,
    Cancel01Icon,
    SparklesIcon,
    Copy01Icon,
    SentIcon,
} from "@hugeicons/core-free-icons";

const phrases = [
    "Hi Mira,\n\nThursday at 2 works for me. I’ll send a calendar invite with the meeting link.",
    "Thanks for sending this over. I’ll review the changes and get back to you tomorrow.",
    "Let me know if you have any questions.",
    "Could you send me the latest version of the proposal?",
    "I’ve attached the updated designs for your review.",
];
const lineHeight = 23;

export interface GhostCompleteProps {
    value?: string;
    defaultValue?: string;
    onChange?: (value: string) => void;
    onAccept?: (value: string, complete: boolean) => void;
    suggestions?: string[];
    suggest?: (value: string, signal: AbortSignal) => string | Promise<string>;
    onError?: (error: unknown) => void;
    onSend?: (draft: string) => void | Promise<void>;
    recipient?: string;
    delay?: number;
    wordByWord?: boolean;
    placeholder?: string;
    ariaLabel?: string;
    disabled?: boolean;
    background?: string;
    editorColor?: string;
    color?: string;
    accent?: string;
    width?: number;
    radius?: number;
    maxRows?: number;
    duration?: number;
    className?: string;
}

export default function GhostComplete({
    value,
    defaultValue = "",
    onChange,
    onAccept,
    suggestions = phrases,
    suggest,
    onError,
    onSend,
    recipient = "",
    delay = 240,
    wordByWord = true,
    placeholder = "Write a reply…",
    ariaLabel = "Reply draft",
    disabled = false,
    background = "#19191b",
    editorColor = "#101012",
    color = "#fafafa",
    accent = "#c3aeff",
    width = 414,
    radius = 21,
    maxRows = 7,
    duration = 190,
    className = "",
}: GhostCompleteProps) {
    const input = useRef<HTMLTextAreaElement>(null);
    const marker = useRef<HTMLSpanElement>(null);
    const ghost = useRef<HTMLDivElement>(null);
    const help = useId();
    const reduce = useReducedMotion();
    const [draft, setDraft] = useState(defaultValue);
    const text = value ?? draft;
    const [result, setResult] = useState<{ query: string; match: string; delay: number } | null>(null);
    const [dismissed, setDismissed] = useState<string | null>(null);
    const [end, setEnd] = useState(true);
    const [composing, setComposing] = useState(false);
    const [enabled, setEnabled] = useState(true);
    const [undo, setUndo] = useState<{ before: string; after: string; match: string } | null>(null);
    const [carry, setCarry] = useState<{ query: string; match: string } | null>(null);
    const [status, setStatus] = useState<"idle" | "pending" | "sent" | "copied" | "error">("idle");
    const jobId = useRef(0);
    const submitting = useRef(false);
    const sending = status === "pending";
    const ready = !!text.trim() && end && !composing && !disabled && enabled && !sending && dismissed !== text;
    const carried = carry?.query === text ? carry.match : "";
    const candidate =
        carried ||
        (suggest
            ? result?.query === text
                ? result.match
                : ""
            : suggestions.find((p) => p.length > text.length && p.toLowerCase().startsWith(text.toLowerCase())) || "");
    const suffix = ready && candidate.toLowerCase().startsWith(text.toLowerCase()) ? candidate.slice(text.length) : "";
    const remote = !!suggest;
    const requesting = ready && remote && !carried;
    if (result && (!requesting || result.query !== text || result.delay !== delay)) setResult(null);
    const busy = requesting && !result;
    const canUndo = undo?.after === text;
    const speed = reduce ? 0 : duration / 1000;
    const providers = useRef({ suggest, onError });
    useEffect(() => {
        providers.current = { suggest, onError };
    }, [suggest, onError]);
    useEffect(() => {
        if (!requesting) return;
        const job = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const match = await providers.current.suggest?.(text, job.signal);
                if (!job.signal.aborted) setResult({ query: text, match: match || "", delay });
            } catch (error) {
                if (!job.signal.aborted) {
                    setResult({ query: text, match: "", delay });
                    providers.current.onError?.(error);
                }
            }
        }, delay);
        return () => {
            clearTimeout(timer);
            job.abort();
        };
    }, [text, requesting, delay]);

    useLayoutEffect(() => {
        const el = input.current,
            caret = marker.current,
            tail = ghost.current;
        if (!el || !caret || !tail) return;
        const align = () => {
            const top = caret.offsetTop;
            tail.style.top = `${top}px`;
            tail.style.textIndent = `${caret.offsetLeft}px`;
            const content = top + Math.max(lineHeight, tail.offsetHeight);
            const height = Math.min(Math.max(4, maxRows) * lineHeight, Math.max(4 * lineHeight, content));
            el.style.height = `${height}px`;
            el.style.paddingBottom = `${Math.max(0, tail.offsetHeight - lineHeight)}px`;
            if (suffix) el.scrollTop = Math.max(0, Math.min(top, content - height));
            tail.style.transform = `translateY(-${el.scrollTop}px)`;
        };
        align();
        const observer = new ResizeObserver(align);
        if (caret.parentElement) observer.observe(caret.parentElement);
        document.fonts?.addEventListener("loadingdone", align);
        return () => {
            observer.disconnect();
            document.fonts?.removeEventListener("loadingdone", align);
        };
    }, [text, suffix, maxRows]);

    useEffect(() => {
        const el = input.current;
        if (el) el.setSelectionRange(el.value.length, el.value.length);
        return () => {
            jobId.current += 1;
        };
    }, []);
    useEffect(() => {
        if (status !== "sent" && status !== "copied") return;
        const timer = setTimeout(() => setStatus("idle"), 1800);
        return () => clearTimeout(timer);
    }, [status]);

    const change = (next: string) => {
        setDismissed(null);
        setUndo(null);
        setCarry(null);
        setResult(null);
        setStatus("idle");
        setDraft(next);
        onChange?.(next);
    };
    const accept = (one = false) => {
        if (!suffix || disabled) return;
        const part = one ? suffix.match(/^\s*\S+/)?.[0] || suffix : suffix;
        const next = text + part;
        change(next);
        setUndo({ before: canUndo ? undo.before : text, after: next, match: candidate });
        setCarry({ query: next, match: candidate });
        onAccept?.(next, part === suffix);
        input.current?.focus({ preventScroll: true });
    };
    const revert = () => {
        if (!canUndo) return;
        change(undo.before);
        setCarry({ query: undo.before, match: undo.match });
        input.current?.focus({ preventScroll: true });
    };
    const submit = async () => {
        if (!text.trim() || disabled || submitting.current) return;
        const current = ++jobId.current;
        submitting.current = true;
        setStatus("pending");
        try {
            if (onSend) await onSend(text);
            else await navigator.clipboard.writeText(text);
        } catch (error) {
            if (current === jobId.current) {
                setStatus("error");
                onError?.(error);
            }
            return;
        } finally {
            if (current === jobId.current) submitting.current = false;
        }
        if (current !== jobId.current) return;
        if (onSend && input.current?.value === text) change("");
        setStatus(onSend ? "sent" : "copied");
    };
    const checkEnd = (el: HTMLTextAreaElement) =>
        setEnd(el.selectionStart === el.value.length && el.selectionEnd === el.value.length);
    const feedback =
        status === "error"
            ? onSend
                ? "Send failed"
                : "Copy failed"
            : status === "sent"
              ? "Sent"
              : status === "copied"
                ? "Copied"
                : sending
                  ? onSend
                      ? "Sending…"
                      : "Copying…"
                  : busy
                    ? "Writing…"
                    : "";
    const action = sending ? feedback : status === "error" ? "Retry" : onSend ? "Send" : "Copy";
    const keepFocus = { onMouseDown: (e: { preventDefault: () => void }) => e.preventDefault() };
    return (
        <div
            className={`relative box-border max-w-full [padding:6px] [font-family:inherit] text-[14px] leading-[1.45] tracking-[-.018em] [box-shadow:0_6px_18px_#0000000c,0_0_0_1px_light-dark(#0000000e,transparent)] data-[disabled=true]:opacity-[.5] ${className ? ` ${className}` : ""}`}
            data-disabled={disabled}
            style={
                {
                    width,
                    borderRadius: radius,
                    background,
                    color,
                    "--gc-ink": color,
                    "--gc-accent": accent,
                    "--gc-surface": editorColor,
                    "--gc-row": `${lineHeight}px`,
                } as CSSProperties
            }>
            <div className="flex items-center gap-[8px] [padding:5px_6px_10px_11px] text-[13px] [font-weight:450] [color:color-mix(in_srgb,currentColor_65%,transparent)]">
                <HugeiconsIcon icon={ReplyIcon} size={16} strokeWidth={1.85} aria-hidden="true" />
                <span className="min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap">
                    {recipient ? (
                        <>
                            Reply to <strong className="[font-weight:550] [color:var(--gc-ink)]">{recipient}</strong>
                        </>
                    ) : (
                        "Reply"
                    )}
                </span>
                <button
                    type="button"
                    className="flex h-[28px] cursor-pointer items-center justify-center gap-[5px] rounded-[10px] border-0 bg-transparent [padding:0_9px] [font-family:inherit] text-[12px] leading-none font-medium tracking-[inherit] text-inherit [outline-offset:2px] hover:[background:color-mix(in_srgb,var(--gc-accent)_14%,transparent)] data-[enabled=true]:[color:var(--gc-accent)] data-[enabled=true]:[background:color-mix(in_srgb,var(--gc-accent)_9%,transparent)]"
                    disabled={disabled || sending}
                    aria-pressed={enabled}
                    aria-label="Smart compose"
                    data-enabled={enabled}
                    onClick={() => {
                        setEnabled(!enabled);
                        setDismissed(null);
                    }}>
                    <motion.span
                        className="flex items-center"
                        animate={busy && !reduce ? { scale: [1, 0.8, 1], rotate: [0, 20, 0] } : { scale: 1, rotate: 0 }}
                        transition={{ duration: busy && !reduce ? 1 : speed, repeat: busy && !reduce ? Infinity : 0 }}>
                        <HugeiconsIcon icon={SparklesIcon} size={15} strokeWidth={1.85} aria-hidden="true" />
                    </motion.span>
                    Assist
                </button>
            </div>
            <div
                className="[padding:13px_10px_10px] [background:var(--gc-surface)] focus-within:[box-shadow:inset_0_0_0_1px_color-mix(in_srgb,currentColor_11%,transparent)]"
                style={{ borderRadius: Math.max(6, radius - 6) }}>
                <div className="relative [margin:0_5px] overflow-hidden text-start [font-family:inherit] text-[15px] leading-[var(--gc-row)] [font-weight:400] tracking-[-.015em] [overflow-wrap:break-word] [word-break:normal] [white-space:pre-wrap] [tab-size:4]">
                    <div
                        aria-hidden="true"
                        className="pointer-events-none invisible absolute start-0 top-0 w-[max-content] max-w-full [overflow-wrap:break-word] [white-space:pre-wrap]">
                        {text}
                        <span ref={marker} className="[display:inline-block] h-[1px] w-0 [vertical-align:top]" />
                    </div>
                    <div
                        ref={ghost}
                        aria-hidden="true"
                        className="pointer-events-none absolute start-0 w-full [overflow-wrap:break-word] [white-space:pre-wrap] [color:color-mix(in_srgb,currentColor_51%,transparent)]">
                        {suffix && (
                            <motion.span
                                key={candidate}
                                initial={reduce ? false : { opacity: 0, filter: "blur(3px)" }}
                                animate={{ opacity: 1, filter: "blur(0px)" }}
                                transition={{ duration: speed }}>
                                {suffix}
                            </motion.span>
                        )}
                    </div>
                    <textarea
                        ref={input}
                        rows={4}
                        className="relative m-0 box-border block w-full [resize:none] overflow-y-auto border-0 bg-transparent p-0 tracking-[inherit] [overflow-wrap:break-word] [white-space:pre-wrap] text-inherit [caret-color:var(--gc-accent)] outline-none [font:inherit] [scrollbar-width:none] [tab-size:4] placeholder:[color:color-mix(in_srgb,currentColor_48%,transparent)]"
                        aria-label={ariaLabel}
                        aria-autocomplete="inline"
                        aria-describedby={help}
                        aria-busy={busy}
                        autoComplete="off"
                        disabled={disabled}
                        readOnly={sending}
                        placeholder={placeholder}
                        value={text}
                        onChange={(e) => {
                            change(e.target.value);
                            checkEnd(e.currentTarget);
                        }}
                        onFocus={(e) => checkEnd(e.currentTarget)}
                        onSelect={(e) => checkEnd(e.currentTarget)}
                        onScroll={(e) => {
                            if (ghost.current) ghost.current.style.transform = `translateY(-${e.currentTarget.scrollTop}px)`;
                        }}
                        onCompositionStart={() => setComposing(true)}
                        onCompositionEnd={(e) => {
                            setComposing(false);
                            checkEnd(e.currentTarget);
                        }}
                        onKeyDown={(e) => {
                            if (composing || e.nativeEvent.isComposing || sending) return;
                            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                                e.preventDefault();
                                submit();
                                return;
                            }
                            if (e.key === "z" && (e.metaKey || e.ctrlKey) && !e.shiftKey && canUndo) {
                                e.preventDefault();
                                revert();
                                return;
                            }
                            if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
                            if (e.key === "Escape" && (suffix || busy)) {
                                e.preventDefault();
                                e.stopPropagation();
                                setDismissed(text);
                                return;
                            }
                            const target = e.currentTarget;
                            if (!suffix || target.selectionStart !== text.length || target.selectionEnd !== text.length) return;
                            if (e.key === "Tab" || (wordByWord && e.key === "ArrowRight")) {
                                e.preventDefault();
                                accept(e.key === "ArrowRight");
                            }
                        }}
                    />
                </div>
                <div className="mt-[18px] flex items-center justify-between gap-[6px]">
                    <div className="flex flex-wrap items-center gap-[2px]">
                        {suffix ? (
                            <>
                                <button
                                    className="flex h-[30px] cursor-pointer items-center justify-center gap-[5px] rounded-[8px] border-0 bg-transparent [padding:0_5px] [font-family:inherit] text-[12px] font-medium tracking-[inherit] [color:color-mix(in_srgb,currentColor_65%,transparent)] hover:text-inherit hover:[background:color-mix(in_srgb,currentColor_6%,transparent)]"
                                    type="button"
                                    {...keepFocus}
                                    onClick={() => accept()}
                                    aria-label="Accept suggestion">
                                    <kbd className="box-border grid h-[20px] min-w-[21px] place-items-center rounded-[5px] [padding:0_5px] [font-family:inherit] text-[11px] leading-none font-medium [background:color-mix(in_srgb,currentColor_12%,transparent)]">
                                        Tab
                                    </kbd>{" "}
                                    Accept
                                </button>
                                {wordByWord && (
                                    <button
                                        className="flex h-[30px] cursor-pointer items-center justify-center gap-[5px] rounded-[8px] border-0 bg-transparent [padding:0_5px] [font-family:inherit] text-[12px] font-medium tracking-[inherit] [color:color-mix(in_srgb,currentColor_65%,transparent)] hover:text-inherit hover:[background:color-mix(in_srgb,currentColor_6%,transparent)]"
                                        type="button"
                                        {...keepFocus}
                                        onClick={() => accept(true)}
                                        aria-label="Accept next word">
                                        <kbd className="box-border grid h-[20px] min-w-[21px] place-items-center rounded-[5px] [padding:0_5px] [font-family:inherit] text-[11px] leading-none font-medium [background:color-mix(in_srgb,currentColor_12%,transparent)]">
                                            <HugeiconsIcon icon={ArrowRight02Icon} size={13} strokeWidth={2} />
                                        </kbd>{" "}
                                        Word
                                    </button>
                                )}
                                <button
                                    className="flex h-[30px] cursor-pointer items-center justify-center gap-[5px] rounded-[8px] border-0 bg-transparent [padding:0_5px] [font-family:inherit] text-[12px] font-medium tracking-[inherit] [color:color-mix(in_srgb,currentColor_65%,transparent)] hover:text-inherit hover:[background:color-mix(in_srgb,currentColor_6%,transparent)]"
                                    type="button"
                                    {...keepFocus}
                                    onClick={() => setDismissed(text)}
                                    aria-label="Dismiss suggestion">
                                    <HugeiconsIcon icon={Cancel01Icon} size={14} strokeWidth={2} />
                                </button>
                            </>
                        ) : feedback ? (
                            <span className="ps-[6px] text-[12px] opacity-[.7]">{!sending && feedback}</span>
                        ) : canUndo ? (
                            <button
                                className="flex h-[30px] cursor-pointer items-center justify-center gap-[5px] rounded-[8px] border-0 bg-transparent [padding:0_5px] [font-family:inherit] text-[12px] font-medium tracking-[inherit] [color:color-mix(in_srgb,currentColor_65%,transparent)] hover:text-inherit hover:[background:color-mix(in_srgb,currentColor_6%,transparent)]"
                                type="button"
                                disabled={disabled}
                                {...keepFocus}
                                onClick={revert}>
                                <HugeiconsIcon icon={ArrowTurnBackwardIcon} size={15} strokeWidth={1.8} />
                                Undo completion
                            </button>
                        ) : null}
                    </div>
                    <motion.button
                        type="button"
                        className="flex h-[34px] shrink-0 cursor-pointer items-center justify-center gap-[7px] border-0 [padding:0_13px] [font-family:inherit] text-[13px] leading-none [font-weight:550] tracking-[inherit] disabled:[cursor:default] disabled:opacity-[.52]"
                        disabled={!text.trim() || disabled || sending}
                        onClick={submit}
                        whileTap={reduce ? undefined : { scale: 0.96 }}
                        style={{ background: color, color: editorColor, borderRadius: Math.min(11, Math.max(5, radius - 10)) }}>
                        {action}{" "}
                        <HugeiconsIcon
                            icon={status === "sent" || status === "copied" ? Tick02Icon : onSend ? SentIcon : Copy01Icon}
                            size={15}
                            strokeWidth={1.95}
                            aria-hidden="true"
                        />
                    </motion.button>
                </div>
            </div>
            <span
                className="absolute h-[1px] w-[1px] overflow-hidden whitespace-nowrap [clip-path:inset(50%)]"
                id={help}
                role="status">
                {feedback ||
                    (suffix
                        ? `Suggestion: ${suffix}. Tab to accept.${wordByWord ? " Right arrow to accept a word." : ""} Escape to dismiss.`
                        : canUndo
                          ? "Suggestion accepted."
                          : "")}
            </span>
        </div>
    );
}
