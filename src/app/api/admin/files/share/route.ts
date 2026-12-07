import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { authedProxyFetch } from "@/lib/admin-api";

// 文件管理 · 分享：POST /api/admin/files/share → 远端 POST /files/share/create（需登录）
//   body: { file_ids: string[], password?: string, download_limit?: number }
//   返回 { share_id, link, password, expiration_time, download_limit, created_at }
//        link 形如 https://<站点>/share/<share_id>（站点前台的分享页）
// GET /api/admin/files/share → 远端 GET /files/share/my（我的分享列表）
//   返回 { page, size, total, shares: [{ id, creator_id, file_ids, allowed_user_groups, is_active, created_at, updated_at }] }
//
// 实测（2026-12-06，线上 1.9.6）：
//  · 空 body 建分享 → 500「文件列表不能为空」（字段名就是 file_ids）
//  · download_limit 生效并回显；password 生效（requires_password）
//  · expiration_time 试过 number / ISO 字符串都没被接受，暂时不做有效期
//  · 列表里的 id 是数字，分享链接里的 share_id 是另一串（如 lCbo），列表拿不到链接，
//    所以「我的分享」只用于查看/停用，复制链接只能在创建成功时立即做
export async function POST(request: NextRequest) {
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ code: 400, message: "请求体格式错误", data: null }, { status: 400 });
    }
    return authedProxyFetch("/files/share/create", { method: "POST", body: JSON.stringify(body) });
}

export async function GET() {
    return authedProxyFetch("/files/share/my", { method: "GET" });
}
