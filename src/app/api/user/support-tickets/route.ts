import type { NextRequest } from "next/server";

import { authedProxyFetch } from "@/lib/admin-api";

// 用户中心 · 我的工单列表：GET /api/user/support-tickets → 远端 /pro/support/tickets/my（需登录）
// 实测：未登录 401；官方前端即调用该路径（带 page / page_size），返回 { list, total }。
export async function GET(request: NextRequest) {
    const search = request.nextUrl.search || "";
    return authedProxyFetch(`/pro/support/tickets/my${search}`, { method: "GET" });
}
