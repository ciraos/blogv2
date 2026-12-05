"use client";

import { useEffect, useRef, useState } from "react";
import { Shuffle } from "lucide-react";

/**
 * 「随机拜访」：从全部友链里抽一位，名字先老虎机式滚几下再跳过去。
 *
 * 两个实现细节：
 *  1. **新标签页必须在 click 里同步打开** —— 放进 setTimeout 之后会被浏览器当成
 *     非用户手势的弹窗直接拦掉（页面看起来"点了没反应"）。所以先 `window.open("about:blank")`
 *     拿到窗口句柄，滚动动画播完再改它的 location。
 *  2. 随机只发生在事件处理里（`Math.random()` 不能出现在 render 里，会被 react-hooks/purity 拦，
 *     也会让服务端与客户端的水合文本对不上）。
 */

export interface RandomVisitLink {
    id: number;
    name: string;
    url: string;
}

/** 滚动次数与间隔：总时长 ~440ms，够看清在滚，又不至于让人等 */
const ROLL_STEPS = 8;
const ROLL_INTERVAL_MS = 55;
/** 名字最短显示宽度，避免滚动时按钮忽宽忽窄 */
const NAME_MIN_WIDTH = "6.5em";

export function LinkRandomVisit({ links }: { links: RandomVisitLink[] }) {
    /** 滚动中正在闪过的名字；null = 没在滚 */
    const [rollingName, setRollingName] = useState<string | null>(null);
    const timers = useRef<number[]>([]);

    // 组件卸载（或快速连点换了一轮）时把没跑完的定时器清掉
    useEffect(() => {
        return () => {
            timers.current.forEach((timer) => window.clearTimeout(timer));
            timers.current = [];
        };
    }, []);

    const visit = () => {
        if (links.length === 0 || rollingName !== null) return;

        const target = links[Math.floor(Math.random() * links.length)];
        const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

        // 先同步开窗（用户手势内），窗口拿不到就退回当前标签页直达
        const win = window.open(reduceMotion ? target.url : "about:blank", "_blank", "noopener,noreferrer");
        if (!win) {
            window.location.href = target.url;
            return;
        }
        if (reduceMotion) return;

        setRollingName(target.name);
        // 中途随机闪几个名字，最后一次一定是真正要去的那位
        for (let step = 0; step < ROLL_STEPS; step += 1) {
            const isLast = step === ROLL_STEPS - 1;
            const timer = window.setTimeout(() => {
                setRollingName(isLast ? target.name : links[Math.floor(Math.random() * links.length)].name);
            }, step * ROLL_INTERVAL_MS);
            timers.current.push(timer);
        }
        const done = window.setTimeout(() => {
            setRollingName(null);
            try {
                win.location.href = target.url;
            } catch {
                // 跨域写 location 在个别浏览器上会抛，兜底走当前标签页
                window.location.href = target.url;
            }
        }, ROLL_STEPS * ROLL_INTERVAL_MS);
        timers.current.push(done);
    };

    return (
        <button
            type="button"
            onClick={visit}
            disabled={links.length === 0}
            aria-label="随机拜访一位朋友"
            className="group inline-flex items-center gap-2 border border-border bg-transparent px-3 py-2 font-mono text-[11px] tracking-wide text-muted-foreground transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
        >
            <Shuffle
                className={`size-3.5 shrink-0 transition-transform ${rollingName !== null ? "animate-pulse" : "group-hover:rotate-180"}`}
                aria-hidden
            />
            <span className="tabular-nums">随机拜访</span>
            <span
                className="truncate text-foreground/80 group-hover:text-primary"
                style={{ minWidth: NAME_MIN_WIDTH, maxWidth: "9em" }}
                aria-live="polite"
            >
                {rollingName ?? "看看是谁"}
            </span>
        </button>
    );
}
