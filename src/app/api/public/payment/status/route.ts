import { publicProxy } from "@/lib/public-proxy";

// 前台可用支付方式（公开）：GET /api/public/payment/status → 远端 /pro/payment/status
export async function GET() {
    const res = await publicProxy("/pro/payment/status", { method: "GET" });
    res.headers.set("Cache-Control", "no-store");
    return res;
}
