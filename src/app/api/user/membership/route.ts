import { authedProxyFetch } from "@/lib/admin-api";

// 我的会员信息：GET /api/user/membership → 远端 GET /pro/membership/my（需登录）
// 实测：未登录 401（说明路由存在，结构待有会员数据时再补类型）。
export async function GET() {
    return authedProxyFetch("/pro/membership/my", { method: "GET" });
}
