import { publicProxy } from "@/lib/public-proxy";

// GET /api/public/captcha/config：本站同源代理，转发远端 /public/captcha/config（公开）。
export async function GET() {
    const res = await publicProxy("/public/captcha/config", { method: "GET" });
    res.headers.set("Cache-Control", "no-store");
    return res;
}
