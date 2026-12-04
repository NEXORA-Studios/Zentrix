"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";

function ThemeProvider({ children, ...props }: React.ComponentProps<typeof NextThemesProvider>) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     return (
    //         <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange {...props}>
    //             <ThemeHotkey />
    //             {children}
    //         </NextThemesProvider>
    //     );
    // ===== 原始 UI 实现结束 =====
}

// function isTypingTarget(target: EventTarget | null) {
//     if (!(target instanceof HTMLElement)) {
//         return false;
//     }
//
//     return (
//         target.isContentEditable || target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT"
//     );
// }

// function ThemeHotkey() {
//     // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
//     return <></>;
//     // ===== 以下为原始 UI 实现（整体注释） =====
//     //     const { resolvedTheme, setTheme } = useTheme();
//     //
//     //     React.useEffect(() => {
//     //         function onKeyDown(event: KeyboardEvent) {
//     //             if (event.defaultPrevented || event.repeat) {
//     //                 return;
//     //             }
//     //
//     //             if (event.metaKey || event.ctrlKey || event.altKey) {
//     //                 return;
//     //             }
//     //
//     //             if (event.key.toLowerCase() !== "d") {
//     //                 return;
//     //             }
//     //
//     //             if (isTypingTarget(event.target)) {
//     //                 return;
//     //             }
//     //
//     //             setTheme(resolvedTheme === "dark" ? "light" : "dark");
//     //         }
//     //
//     //         window.addEventListener("keydown", onKeyDown);
//     //
//     //         return () => {
//     //             window.removeEventListener("keydown", onKeyDown);
//     //         };
//     //     }, [resolvedTheme, setTheme]);
//     //
//     //     return null;
//     // ===== 原始 UI 实现结束 =====
// }

export { ThemeProvider };
