import { NextResponse } from "next/server";

import { API_URL } from "@/lib/api";

// 分享页 · 公开详情：GET /api/share/{id}?sign=… → 远端 GET /files/share/{id}（公开，无需登录）
//
// sign：分享设了密码时，先 POST /api/share/verify-password 拿 token，再带 `?sign=` 才能看到文件列表；
// 没有密码的分享直接能看到 files。
// 语义注意：远端对不存在的分享返回 HTTP 200 + { code: 404, message: "分享不存在" }，
// 所以这里不能只看状态码，把 body 原样透传、由页面按 code 判。
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
    const { id } = await context.params;
    if (!id) return NextResponse.json({ code: 400, message: "缺少分享 ID", data: null }, { status: 400 });

    const sign = new URL(request.url).searchParams.get("sign");
    const query = sign ? `?sign=${encodeURIComponent(sign)}` : "";

    let res: Response;
    try {
        res = await fetch(`${API_URL}/files/share/${encodeURIComponent(id)}${query}`, {
            headers: { Accept: "application/json" },
            cache: "no-store",
        });
    } catch {
        return NextResponse.json({ code: 502, message: "无法连接后端服务", data: null }, { status: 502 });
    }

    const json: unknown = await res.json().catch(() => null);
    return NextResponse.json(json ?? { code: res.status, message: "分享信息解析失败", data: null });
}
