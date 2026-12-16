"use client";

/**
 * 深浅色切换的过渡动画。
 *
 * 两条路：
 *  · 支持 View Transitions（Chrome / Edge 111+、Safari 18+）：从**点击位置**做一个圆形扩散，
 *    新主题从按钮处往外铺开，旧主题留在下面 —— 比整页硬切柔和很多。
 *    定时主题（没有点击位置）就从视口中心扩散。
 *  · 不支持（或系统开了「减少动态效果」）：不支持时退化成 380ms 的全局颜色过渡；
 *    减少动态效果时直接切换，不做动画。
 *
 * 注意：next-themes 的 `setTheme` 只是改 state，真正把 class 写到 <html> 是在后面的 effect 里，
 * 所以 View Transition 的回调里要等新 class 落地后再 resolve，否则浏览器拍到的「新快照」
 * 还是旧主题，过渡完会突然再翻一次。
 */

type ThemeName = "light" | "dark";
type ThemeSetter = (theme: ThemeName) => void;

const TRANSITION_CLASS = "theme-transition";
let fallbackTimer: number | null = null;

function reduceMotion(): boolean {
    return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** 当前真正生效的主题：以 <html> 上的 class 为准（定时主题下 resolvedTheme 可能不同步） */
export function currentThemeName(): ThemeName {
    return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

/** 不支持 View Transitions 时的兜底：给整页挂一会儿全局颜色过渡 */
function fallbackTransition(apply: () => void): void {
    const root = document.documentElement;
    root.classList.add(TRANSITION_CLASS);
    apply();
    if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
    fallbackTimer = window.setTimeout(() => {
        root.classList.remove(TRANSITION_CLASS);
        fallbackTimer = null;
    }, 380);
}

function run(setTheme: ThemeSetter, next: ThemeName, origin?: { x: number; y: number } | null): void {
    const root = document.documentElement;
    const apply = () => setTheme(next);

    if (reduceMotion()) {
        apply();
        return;
    }

    const doc = document as Document & {
        startViewTransition?: (callback: () => void | Promise<void>) => { ready: Promise<void> };
    };

    if (typeof doc.startViewTransition !== "function") {
        fallbackTransition(apply);
        return;
    }

    const transition = doc.startViewTransition(() => {
        apply();
        // 等新主题 class 落地（MutationObserver，不用 rAF：后台标签页里 rAF 会被节流）
        return new Promise<void>((resolve) => {
            let settled = false;
            let timer = 0;
            const finish = () => {
                if (settled) return;
                settled = true;
                window.clearTimeout(timer);
                observer.disconnect();
                resolve();
            };
            const observer = new MutationObserver(() => {
                if (root.classList.contains(next)) finish();
            });
            if (root.classList.contains(next)) {
                finish();
                return;
            }
            observer.observe(root, { attributes: true, attributeFilter: ["class"] });
            // 保险：最多等 200ms，不让过渡卡住
            timer = window.setTimeout(finish, 200);
        });
    });

    transition.ready
        .then(() => {
            const x = origin ? origin.x : window.innerWidth / 2;
            const y = origin ? origin.y : window.innerHeight / 2;
            const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
            root.animate(
                { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
                {
                    duration: 460,
                    easing: "cubic-bezier(0.22, 0.61, 0.36, 1)",
                    fill: "both",
                    pseudoElement: "::view-transition-new(root)",
                }
            );
        })
        .catch(() => {
            // 过渡被打断（例如连着点了两下）：主题已经切过去了，忽略即可
        });
}

/** 在当前位置 toggle 深/浅色（点击按钮时把 clientX/clientY 传进来，圆形扩散从那里开始） */
export function toggleTheme(setTheme: ThemeSetter, origin?: { x: number; y: number } | null): void {
    if (typeof document === "undefined") return;
    run(setTheme, currentThemeName() === "dark" ? "light" : "dark", origin ?? null);
}

/** 切到指定主题（定时主题等没有点击位置时用；已经是对应主题就跳过动画） */
export function applyTheme(setTheme: ThemeSetter, next: ThemeName): void {
    if (typeof document === "undefined") return;
    if (currentThemeName() === next) {
        setTheme(next);
        return;
    }
    run(setTheme, next, null);
}
