import type { NextRequest } from "next/server";

import { optionalAuthProxyFetch } from "@/lib/admin-api";

// 创建商品订单（登录可选）：POST /api/public/product/order → 远端 /pro/payment/product/order
export async function POST(request: NextRequest) {
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        body = {};
    }
    return optionalAuthProxyFetch("/pro/payment/product/order", {
        method: "POST",
        body: JSON.stringify(body),
    });
}
