import { request } from "@/lib/api";

/**
 * 文件分享相关接口（数据来自远端 `/files/share/*`，路径与字段均为 2026-12-06 实测）。
 *
 * 前缀口径：
 *  - 管理端（创建 / 我的分享 / 删除）走本应用的 `/api/admin/files/share*` 同源代理，带登录 cookie；
 *  - 分享页（读详情 / 校验密码 / 下载）走 `/api/share/*`，公开、无需登录。
 */

/** 创建分享的返回（后端 `POST /files/share/create`） */
export interface ShareCreateResult {
    share_id: string;
    /** 站点前台的分享页地址，形如 `https://<站点>/share/<share_id>` */
    link: string;
    password?: string | null;
    expiration_time?: string | null;
    download_limit?: number | null;
    created_at: string;
}

/** 「我的分享」列表项（后端 `GET /files/share/my`）——注意没有分享 token，拿不到 link */
export interface MyShareItem {
    id: number;
    creator_id: number;
    file_ids: string[];
    allowed_user_groups: number[];
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface MyShareList {
    page: number;
    size: number;
    total: number;
    shares: MyShareItem[];
}

/** 分享里的单个文件 */
export interface SharedFile {
    id: string;
    name: string;
    type: number;
    size: number;
    updated_at: string;
    thumbnail_url: string | null;
}

/** 分享详情（后端 `GET /files/share/{id}`，公开） */
export interface ShareInfo {
    share_id: string;
    files: SharedFile[];
    creator_name: string | null;
    created_at: string;
    expiration_time: string | null;
    is_expired: boolean;
    download_count: number;
    download_limit: number | null;
    payment_amount: number | null;
    show_readme: boolean;
    readme_content: string | null;
    requires_password: boolean;
    allowed_user_groups: number[];
    access_denied: boolean;
    requires_upgrade: boolean;
}

/** 创建分享：password / downloadLimit 都可选；不传就是公开直取 */
export async function createShareApi(
    fileIds: string[],
    options?: { password?: string; downloadLimit?: number }
): Promise<ShareCreateResult> {
    const body: Record<string, unknown> = { file_ids: fileIds };
    if (options?.password?.trim()) body.password = options.password.trim();
    if (typeof options?.downloadLimit === "number" && options.downloadLimit > 0) {
        body.download_limit = options.downloadLimit;
    }
    return request<ShareCreateResult>("/api/admin/files/share", {
        method: "POST",
        body: JSON.stringify(body),
    });
}

/** 我的分享列表 */
export async function getMySharesApi(): Promise<MyShareList> {
    return request<MyShareList>("/api/admin/files/share", { method: "GET" });
}

/** 删除（停用）分享；`shareId` 用创建时返回的 share_id */
export async function deleteShareApi(shareId: string): Promise<unknown> {
    return request<unknown>(`/api/admin/files/share/${encodeURIComponent(shareId)}`, { method: "DELETE" });
}

/** 读分享详情（公开）；带密码的分享要传 sign 才会返回 files */
export async function getShareInfoApi(shareId: string, sign?: string): Promise<ShareInfo> {
    const query = sign ? `?sign=${encodeURIComponent(sign)}` : "";
    return request<ShareInfo>(`/api/share/${encodeURIComponent(shareId)}${query}`, { method: "GET" });
}

/** 校验分享密码，成功返回 sign（后续请求带上它） */
export async function verifySharePasswordApi(shareId: string, password: string): Promise<string> {
    const data = await request<{ token?: string }>("/api/share/verify-password", {
        method: "POST",
        body: JSON.stringify({ share_id: shareId, password }),
    });
    const token = data?.token;
    if (!token) throw new Error("密码校验未返回 sign");
    return token;
}

/** 分享内文件的下载地址（同源代理，浏览器直接点） */
export function shareDownloadUrl(shareId: string, fileId: string, sign?: string): string {
    const path = `/api/share/${encodeURIComponent(shareId)}/download/${encodeURIComponent(fileId)}`;
    return sign ? `${path}?sign=${encodeURIComponent(sign)}` : path;
}
