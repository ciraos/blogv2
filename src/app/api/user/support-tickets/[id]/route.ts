import type { NextRequest } from "next/server";

import { authedProxyFetch } from "@/lib/admin-api";

// 我的工单 · 详情：GET /api/user/support-tickets/{id} → 远端 /pro/support/tickets/{id}（需登录）
export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
    const { id } = await context.params;
    return authedProxyFetch(`/pro/support/tickets/${encodeURIComponent(id)}`, { method: "GET" });
}
