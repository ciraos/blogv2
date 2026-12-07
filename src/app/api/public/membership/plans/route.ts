import { NextResponse } from "next/server";

import { API_URL } from "@/lib/api";

// 前台会员套餐：GET /api/public/membership/plans → 远端 GET /pro/membership/plans（公开）
// 实测（2026-12-06）：200 { list: [], message: "查询成功" }，与后台套餐接口同构。
export async function GET() {
    let res: Response;
    try {
        res = await fetch(`${API_URL}/pro/membership/plans`, {
            headers: { Accept: "application/json" },
            cache: "no-store",
        });
    } catch {
        return NextResponse.json({ code: 502, message: "无法连接后端服务", data: null }, { status: 502 });
    }
    const json: unknown = await res.json().catch(() => null);
    return NextResponse.json(json ?? { code: res.status, message: "套餐列表解析失败", data: null });
}
