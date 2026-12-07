import type { NextRequest } from "next/server";

import { authedProxyFetch } from "@/lib/admin-api";

// 我的订单：GET /api/user/orders?page=&page_size= → 远端 GET /pro/orders（需登录）
// 实测：未登录 401；带 token 返回 { orders: [], page, size, total }。
export async function GET(request: NextRequest) {
    const search = request.nextUrl.search || "";
    return authedProxyFetch(`/pro/orders${search}`, { method: "GET" });
}
