import { NextResponse } from "next/server";

import { API_URL } from "@/lib/api";

// 分享页 · 下载：GET /api/share/{id}/download/{fileId}?sign=… → 远端 GET /files/share/{id}/download/{fileId}
//
// 二进制透传（图片 / 压缩包 / 视频都会走这里）：不解析 body，直接把流和必要的头带回去。
// 带密码的分享必须先拿到 sign，否则远端会拒绝（业务错误是 JSON，这里按 content-type 分流）。
export async function GET(request: Request, context: { params: Promise<{ id: string; fileId: string }> }) {
    const { id, fileId } = await context.params;
    if (!id || !fileId) {
        return NextResponse.json({ code: 400, message: "缺少参数", data: null }, { status: 400 });
    }

    const sign = new URL(request.url).searchParams.get("sign");
    const query = sign ? `?sign=${encodeURIComponent(sign)}` : "";

    let upstream: Response;
    try {
        upstream = await fetch(`${API_URL}/files/share/${encodeURIComponent(id)}/download/${encodeURIComponent(fileId)}${query}`, {
            cache: "no-store",
        });
    } catch {
        return NextResponse.json({ code: 502, message: "无法连接后端服务", data: null }, { status: 502 });
    }

    if (!upstream.ok) {
        const text = await upstream.text().catch(() => "");
        return NextResponse.json(
            { code: upstream.status, message: text.slice(0, 200) || `下载失败（HTTP ${upstream.status}）`, data: null },
            { status: upstream.status }
        );
    }

    const headers = new Headers();
    for (const key of ["content-type", "content-length", "content-disposition", "last-modified", "etag"]) {
        const value = upstream.headers.get(key);
        if (value) headers.set(key, value);
    }
    // 分享下载是「一次一取」，不让中间层缓存，避免下载次数统计与内容不一致
    headers.set("Cache-Control", "no-store");

    return new Response(upstream.body, { status: 200, headers });
}
