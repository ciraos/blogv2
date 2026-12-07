import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { API_URL } from "@/lib/api";

// 分享页 · 密码校验：POST /api/share/verify-password { share_id, password }
// → 远端 POST /files/share/verify-password（公开）
//   成功：{ code: 200, data: { token } }，token 就是后续请求里的 `sign`
//   失败：HTTP 401 + { code: 401, message: "密码错误" }
export async function POST(request: NextRequest) {
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ code: 400, message: "请求体格式错误", data: null }, { status: 400 });
    }

    let res: Response;
    try {
        res = await fetch(`${API_URL}/files/share/verify-password`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(body),
            cache: "no-store",
        });
    } catch {
        return NextResponse.json({ code: 502, message: "无法连接后端服务", data: null }, { status: 502 });
    }

    const json: unknown = await res.json().catch(() => null);
    if (!json) {
        return NextResponse.json({ code: res.status, message: `密码校验失败（HTTP ${res.status}）`, data: null }, { status: res.status });
    }
    return NextResponse.json(json, { status: res.ok ? 200 : res.status });
}
