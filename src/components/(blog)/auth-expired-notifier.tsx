"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

/** 最近一次尝试续期的时间戳（同标签页）。用来防「续期成功但页面仍判过期」时的死循环。 */
const REFRESH_GUARD_KEY = "auth:last-refresh-at";
const REFRESH_GUARD_MS = 60_000;

function recentlyRefreshed(): boolean {
    try {
        const at = Number(window.sessionStorage.getItem(REFRESH_GUARD_KEY) ?? 0);
        return Number.isFinite(at) && Date.now() - at < REFRESH_GUARD_MS;
    } catch {
        // 隐私模式下 sessionStorage 可能不可用：当作没续过，允许试一次
        return false;
    }
}

function markRefreshed(): void {
    try {
        window.sessionStorage.setItem(REFRESH_GUARD_KEY, String(Date.now()));
    } catch {
        // 忽略
    }
}

/**
 * 登录态失效的处理（挂在 (blog) 布局内）：
 * 服务端组件拿 /user/info 探到 401 后，把 expired 置为 true 传进来。
 *
 * 这里先试**一次静默续期**（POST /api/auth/refresh，用 30 天的 refresh_token 换新的 accessToken）：
 *   · 成功 → router.refresh()，服务端重新取到用户信息，用户视角完全无感；
 *   · 失败（refresh 也过期 / 后端连不上）→ 清 cookie + 提示「登录已过期，请重新登录」。
 *
 * 防死循环：续期成功后若页面**仍然**判过期（例如后端拒绝了这个 token），
 * 60 秒内不再试第二次，直接走登出分支。
 */
export function AuthExpiredNotifier({ expired }: { expired: boolean }) {
    const router = useRouter();
    const notifiedRef = useRef(false);

    useEffect(() => {
        if (!expired || notifiedRef.current) return;
        notifiedRef.current = true;

        let cancelled = false;
        // React Compiler 规则：不在 effect 内同步执行副作用逻辑，用宏任务包裹
        const timer = setTimeout(async () => {
            const canTryRefresh = !recentlyRefreshed();
            if (canTryRefresh) markRefreshed();

            let refreshed = false;
            if (canTryRefresh) {
                try {
                    const res = await fetch("/api/auth/refresh", { method: "POST" });
                    refreshed = res.ok;
                } catch {
                    // 网络异常：当作续期失败，走登出提示（cookie 由路由决定是否清）
                    refreshed = false;
                }
            }
            if (cancelled) return;

            if (refreshed) {
                // 续期成功：刷新服务端布局即可，不打扰用户
                router.refresh();
                return;
            }

            try {
                await fetch("/api/auth/logout?redirect=0");
            } catch {
                // 登出接口失败也继续提示（不阻塞用户知晓状态）
            }
            if (cancelled) return;
            toast.error("登录已过期，请重新登录");
            router.refresh();
        }, 0);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [expired, router]);

    return null;
}
