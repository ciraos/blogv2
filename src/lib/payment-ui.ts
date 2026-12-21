/**
 * 前台支付相关的共用常量与展示辅助（会员页 / 商品购买共用）。
 */

import QRCode from "qrcode";

/** 支付方式枚举 → 展示名（与官方前端一致） */
export const PAYMENT_PROVIDER_LABELS: Record<string, string> = {
    ALIPAY: "支付宝",
    WECHAT: "微信支付",
    EPAY: "易支付",
    HUPIJIAO: "虎皮椒",
};

/** 前台只展示支付宝 / 微信支付（官方 filterStorefrontProviders 口径） */
export function filterStorefrontProviders(providers?: string[] | null): string[] {
    return (providers ?? []).filter((provider) => provider === "ALIPAY" || provider === "WECHAT");
}

/**
 * 后端支付返回的二维码可能是：
 *  - data:image/... 图片数据
 *  - 纯 base64 图片
 *  - 需要前端自己编码的字符串（支付链接 / weixin:// 等）
 * 统一转成可直接渲染的 <img src>。
 */
export async function resolvePaymentQrSrc(raw: string): Promise<string> {
    const value = raw.trim();
    if (!value) throw new Error("二维码内容为空");
    if (value.startsWith("data:image/")) return value;
    const looksLikeUrl = /^https?:\/\//i.test(value) || value.startsWith("weixin://");
    if (!looksLikeUrl && /^[A-Za-z0-9+/=\s]+$/.test(value)) {
        return `data:image/png;base64,${value.replace(/\s+/g, "")}`;
    }
    return QRCode.toDataURL(value, { width: 440, margin: 1 });
}

export function formatPriceCents(cents: number): string {
    if (!Number.isFinite(cents)) return "—";
    return `¥${(cents / 100).toFixed(2)}`;
}
