import type { NextRequest } from "next/server";

import { optionalAuthProxyFetch } from "@/lib/admin-api";

// 订单找回（登录可选）：POST /api/public/product/recover → 远端 /pro/payment/product/recover
export async function POST(request: NextRequest) {
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        body = {};
    }
    return optionalAuthProxyFetch("/pro/payment/product/recover", {
        method: "POST",
        body: JSON.stringify(body),
    });
}
