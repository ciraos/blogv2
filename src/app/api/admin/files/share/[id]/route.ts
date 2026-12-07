import { NextResponse } from "next/server";

import { authedProxyFetch } from "@/lib/admin-api";

// 文件管理 · 停用/删除分享：DELETE /api/admin/files/share/{id} → 远端 DELETE /files/share/{id}（需登录）
// {id} 用创建时返回的 share_id（如 lCbo）；删除后链接立即失效（实测 200「删除成功」）。
export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
    const { id } = await context.params;
    if (!id) return NextResponse.json({ code: 400, message: "缺少分享 ID", data: null }, { status: 400 });
    return authedProxyFetch(`/files/share/${encodeURIComponent(id)}`, { method: "DELETE" });
}
