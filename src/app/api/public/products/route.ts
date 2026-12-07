import { NextResponse } from "next/server";

import { API_URL } from "@/lib/api";

// 前台商品列表：GET /api/public/products?page=&page_size= → 远端 GET /pro/products（公开）
// 实测（2026-12-06）：直接打线上返回 200 { list: [], total: 0, page: 1, page_size: 20 }，
// 本机这个新号后台还没上架商品，所以列表是空的。
export async function GET(request: Request) {
    const search = new URL(request.url).search || "";
    let res: Response;
    try {
        res = await fetch(`${API_URL}/pro/products${search}`, {
            headers: { Accept: "application/json" },
            cache: "no-store",
        });
    } catch {
        return NextResponse.json({ code: 502, message: "无法连接后端服务", data: null }, { status: 502 });
    }
    const json: unknown = await res.json().catch(() => null);
    return NextResponse.json(json ?? { code: res.status, message: "商品列表解析失败", data: null });
}
