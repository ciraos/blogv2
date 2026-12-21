import type { NextRequest } from "next/server";

import { authedProxyFetch } from "@/lib/admin-api";

// 创建会员订单（需登录）：POST /api/user/membership/order → 远端 /pro/payment/membership/order
export async function POST(request: NextRequest) {
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        body = {};
    }
    return authedProxyFetch("/pro/payment/membership/order", {
        method: "POST",
        body: JSON.stringify(body),
    });
}
