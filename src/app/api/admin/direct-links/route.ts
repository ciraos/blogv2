import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { authedProxyFetch } from "@/lib/admin-api";
import { applyEditionMediaPrefixDeep } from "@/lib/media-link";

// 文件管理 · 直链：POST /api/admin/direct-links → 远端 POST /direct-links
// body: { file_ids: ["文件的公共ID"] }，返回 [{ link: "/api/f/xxx/name.png", file_url: "anzhiyu://my/name.png" }]
//
// 用途：设置里上传图片到文件管理后，用它拿到可直接写进站点配置的图片地址。
//
// 前缀按发行版改一次（lib/media-link.ts）：PRO 后端写 `/api/pro/f/…`（与后台/官方主题一致），
// 社区版写 `/api/f/…`（社区没有 /api/pro 路由）。其它字段（含 `anzhiyu://` 虚拟路径）原样透传。
export async function POST(request: NextRequest) {
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ code: 400, message: "请求体格式错误", data: null }, { status: 400 });
    }

    const res = await authedProxyFetch("/direct-links", { method: "POST", body: JSON.stringify(body) });

    // 只改写 2xx 的 JSON payload；失败响应原样返回（错误信息、状态码都不动）
    if (!res.ok) return res;
    const json: unknown = await res.clone().json().catch(() => null);
    if (json === null) return res;

    return NextResponse.json(await applyEditionMediaPrefixDeep(json), { status: res.status });
}
