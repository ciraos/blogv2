"use client";

import { useEffect } from "react";

/**
 * 后台「页面样式 → 页面功能 → 关闭右键菜单」（DISABLE_RIGHT_MENU）的前台执行端。
 * 只在博客前台挂载（admin 不受影响）；关闭时什么都不做。
 */
export function RightClickGuard({ enabled }: { enabled: boolean }) {
    useEffect(() => {
        if (!enabled) return;
        const onContextMenu = (event: MouseEvent) => {
            event.preventDefault();
        };
        document.addEventListener("contextmenu", onContextMenu);
        return () => document.removeEventListener("contextmenu", onContextMenu);
    }, [enabled]);

    return null;
}
