import { publicProxy } from "@/lib/public-proxy";

// GET /api/public/captcha/image：本站同源代理，转发远端 /public/captcha/image（公开，仅 provider=image 可用）。
export async function GET() {
    // 上游响应带 `Cache-Control: public, max-age=10`，反向代理/CDN 会按 URL 缓存 GET，
    // 导致短时间内反复拿到同一道题（第一张被消费后，后面的提交全报「验证码已过期」）。
    // 每次请求带时间戳参数打破缓存，并覆盖响应头禁止本站/浏览器缓存。
    const res = await publicProxy("/public/captcha/image", {
        method: "GET",
        searchParams: new URLSearchParams({ _t: String(Date.now()) }),
    });
    res.headers.set("Cache-Control", "no-store");
    return res;
}
