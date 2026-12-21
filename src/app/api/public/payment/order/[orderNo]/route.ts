import type { NextRequest } from "next/server";

import { publicProxy } from "@/lib/public-proxy";

// 支付订单状态查询（公开）：GET /api/public/payment/order/{orderNo} → 远端 /pro/payment/order/{orderNo}
export async function GET(_request: NextRequest, context: { params: Promise<{ orderNo: string }> }) {
    const { orderNo } = await context.params;
    return publicProxy(`/pro/payment/order/${encodeURIComponent(orderNo)}`, { method: "GET" });
}
