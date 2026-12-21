import { cache } from "react";

import { API_URL } from "@/lib/api";

/**
 * 后端版本信息（服务端读取，1 小时缓存）。
 *
 * 社区版注册的是 `GET /api/version`（data: { version, commit, date, go_version }）；
 * PRO 版同时有 `/pro/version`（多一个 community_version 字段）。先取 /version，失败再回退 /pro/version。
 */
export interface BackendVersionInfo {
    version: string;
    commit?: string;
    date?: string;
    goVersion?: string;
    edition?: "pro" | "community";
}

interface VersionEnvelope {
    code?: number;
    data?: {
        version?: string;
        community_version?: string;
        commit?: string;
        date?: string;
        go_version?: string;
    };
}

async function fetchVersion(path: string, edition: "community" | "pro"): Promise<BackendVersionInfo | null> {
    if (!API_URL) return null;
    try {
        const res = await fetch(`${API_URL}${path}`, {
            next: { revalidate: 3600 },
            headers: { Accept: "application/json" },
        });
        if (!res.ok) return null;
        const json = (await res.json()) as VersionEnvelope;
        const data = json?.data;
        const version = data?.version || data?.community_version;
        if (!version) return null;
        return {
            version,
            commit: data?.commit || undefined,
            date: data?.date || undefined,
            goVersion: data?.go_version || undefined,
            edition,
        };
    } catch {
        return null;
    }
}

export const getBackendVersionInfo = cache(async (): Promise<BackendVersionInfo | null> => {
    const community = await fetchVersion("/version", "community");
    if (community) return community;
    return fetchVersion("/pro/version", "pro");
});
