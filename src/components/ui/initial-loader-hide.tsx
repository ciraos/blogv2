"use client";

import { useEffect } from "react";

/**
 * 首屏加载动画至少显示这么久再淡出。
 *
 * 不加下限的话，本地/缓存命中时动画常常只闪 30~50ms —— 比直接白屏更像「页面抽了一下」。
 * 160ms 是「能看出这是加载动画、又不至于拖慢」的折中。
 */
const MIN_VISIBLE_MS = 160;

/**
 * 首屏加载动画的开关（不渲染任何 DOM）。
 *
 * 只做一件事：hydration 完成后给 `<html>` 打上 `data-loaded="true"`，`#initial-loader`
 * 由 CSS 在 0.3s 内淡出。动画的标记与样式都在 `InitialLoader` 里，这里不复制一份。
 *
 * 只用一次：layout 不会因为组内软导航重新挂载，所以进入站点后不会再走这段逻辑。
 */
export function InitialLoaderHide() {
    useEffect(() => {
        const html = document.documentElement;
        // 已经撤过（例如同文档里换了 layout、或 StrictMode 二次执行）就不再排一次定时器
        if (html.dataset.loaded === "true") return;

        const timer = window.setTimeout(() => {
            html.dataset.loaded = "true";
        }, MIN_VISIBLE_MS);

        return () => window.clearTimeout(timer);
    }, []);

    return null;
}
