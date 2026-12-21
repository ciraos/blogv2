import type { NextRequest } from "next/server";

import { authedProxyFetch } from "@/lib/admin-api";

// 目录树（递归列出文件夹下全部文件 + 签名下载地址）：GET /api/admin/folder/tree/:id → 远端 GET /folder/tree/:id
export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
    const { id } = await context.params;
    return authedProxyFetch(`/folder/tree/${encodeURIComponent(id)}`, { method: "GET" });
}
