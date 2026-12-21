import type { NextRequest } from "next/server";

import { authedProxyFetch } from "@/lib/admin-api";

// 我的工单 · 回复：POST /api/user/support-tickets/{id}/reply → 远端 /pro/support/tickets/{id}/reply（需登录）
export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
    const { id } = await context.params;
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        body = {};
    }
    return authedProxyFetch(`/pro/support/tickets/${encodeURIComponent(id)}/reply`, {
        method: "POST",
        body: JSON.stringify(body),
    });
}
