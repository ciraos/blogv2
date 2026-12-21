import type { NextRequest } from "next/server";

import { authedProxyFetch } from "@/lib/admin-api";

// 浏览器直传云存储完成后的收尾：POST /api/admin/file/upload/finalize → 远端 POST /file/upload/finalize
// body: { uri, policy_id, size }；后端校验云端对象存在后创建逻辑文件记录。
export async function POST(request: NextRequest) {
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        body = {};
    }
    return authedProxyFetch("/file/upload/finalize", {
        method: "POST",
        body: JSON.stringify(body),
    });
}
