import { getBackendEdition, type BackendEdition } from "@/lib/edition";

/**
 * 本站文件直链的前缀互换：按后端发行版决定写 `/api/f/…` 还是 `/api/pro/f/…`。
 *
 * **只给服务端用**（Route Handler / RSC）：要读 `API_URL` 与 `NEXT_PUBLIC_SITE_URL` 做发行版探测和
 * 本站域名判断；客户端组件不要在浏览器里 import 它。
 *
 * 事实依据（实测 + 源码）：
 *  - `/api/f/{publicID}/{文件名}` 是社区版的直链，PRO 也保留（同一个 handler）；
 *  - `/api/pro/f/{publicID}/{文件名}` 是 PRO 层的前缀，实测 **302 跳到 `/api/f/…`**，同一文件；
 *  - 社区版根本没有 `/api/pro` 路由，带 pro 前缀直接 404。
 *
 * 所以：PRO 环境生成带 pro 的链接（与后台/官方主题写出来的形态一致），社区环境必须落回 `/api/f/`。
 * 只改这两个前缀，其它地址原样返回：第三方 CDN、Gravatar、`/static/`、`/needcache/`、
 * `anzhiyu://…` 虚拟路径、`/api/pro/images/…` 都没动。
 */
const COMMUNITY_LINK_PREFIX = "/api/f/";
const PRO_LINK_PREFIX = "/api/pro/f/";

/**
 * 哪些主机名算「本站」——绝对地址只在自己域名上换前缀。
 *
 * 后端有时回绝对地址（`https://<站点域名>/api/f/…`）。若一股脑把所有 `/api/f/` 绝对地址都改成
 * `/api/pro/f/`，第三方 CDN 上恰好同名的路径也会被改坏（它上面并没有 pro 这层）。
 * 主机名取站点/后端配置，两者都没有时退回「不改绝对地址」，宁可不动也不乱改。
 */
const OWN_HOSTS = new Set(
    [process.env.NEXT_PUBLIC_SITE_URL, process.env.SITE_URL, process.env.NEXT_PUBLIC_API_URL, process.env.API_URL]
        .map((value) => {
            if (!value) return null;
            try {
                return new URL(value).host;
            } catch {
                return null;
            }
        })
        .filter((host): host is string => Boolean(host))
);

/** 纯函数版（给测试 / 已知发行版的调用方用） */
export function applyMediaPrefix(url: string, edition: BackendEdition): string {
    if (!url) return url;

    const target = edition === "pro" ? PRO_LINK_PREFIX : COMMUNITY_LINK_PREFIX;
    const swap = (pathname: string): string | null => {
        if (pathname.startsWith(PRO_LINK_PREFIX)) return `${target}${pathname.slice(PRO_LINK_PREFIX.length)}`;
        if (pathname.startsWith(COMMUNITY_LINK_PREFIX)) return `${target}${pathname.slice(COMMUNITY_LINK_PREFIX.length)}`;
        return null;
    };

    // 站内相对路径：直接换前缀
    const relative = swap(url);
    if (relative) return relative;

    // 绝对地址：只在本站域名上换 pathname，域名 / 查询串 / 锚点都保留
    try {
        const parsed = new URL(url);
        if (OWN_HOSTS.size > 0 && !OWN_HOSTS.has(parsed.host)) return url;
        const swapped = swap(parsed.pathname);
        if (!swapped) return url;
        parsed.pathname = swapped;
        return parsed.toString();
    } catch {
        // 非绝对 URL（含 `anzhiyu://…` 这类自定义协议）：不碰
        return url;
    }
}

/** 问一次后端发行版（`getBackendEdition` 自带一小时缓存 + BACKEND_EDITION 覆盖），再改前缀 */
export async function applyEditionMediaPrefix(url: string): Promise<string> {
    if (!url) return url;
    return applyMediaPrefix(url, await getBackendEdition());
}

/**
 * 递归改写一段 JSON 里所有字符串字段的直链前缀。
 *
 * 用在「后端返回什么就转发什么」的代理路由里（如 `POST /direct-links` 返回
 * `[{ link: "/api/f/…", file_url: "anzhiyu://…" }]`），避免为了改一个字段而逐层手抄结构 ——
 * 后端以后加字段也不用跟着改。
 */
export function applyMediaPrefixDeep<T>(value: T, edition: BackendEdition): T {
    if (typeof value === "string") return applyMediaPrefix(value, edition) as unknown as T;
    if (Array.isArray(value)) return value.map((item) => applyMediaPrefixDeep(item, edition)) as unknown as T;
    if (value && typeof value === "object") {
        const out: Record<string, unknown> = {};
        for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
            out[key] = applyMediaPrefixDeep(item, edition);
        }
        return out as unknown as T;
    }
    return value;
}

/** 同上，但自己去问发行版 */
export async function applyEditionMediaPrefixDeep<T>(value: T): Promise<T> {
    return applyMediaPrefixDeep(value, await getBackendEdition());
}
