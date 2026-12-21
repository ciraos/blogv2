/**
 * 人机验证（后端 pkg/service/captcha）的公共契约与请求辅助。
 *
 * 后端支持四种方式（`captcha.provider`）：
 *   none / turnstile / geetest / image
 * 前端统一先读 `GET /public/captcha/config`，再按 provider 展示对应控件并提交字段：
 *   - turnstile：turnstile_token
 *   - geetest：geetest_lot_number / geetest_captcha_output / geetest_pass_token / geetest_gen_time
 *   - image：image_captcha_id / image_captcha_answer（答案一次性消费，失败后需重新获取）
 *
 * 服务端同源路由转发请求体时用 `pickCaptchaFields` 挑出这些字段原样透传。
 */

export type CaptchaProvider = "none" | "turnstile" | "geetest" | "image";

export interface CaptchaConfig {
    provider: CaptchaProvider;
    /** turnstile 公开公钥 */
    turnstile_site_key?: string;
    /** geetest 公开 Captcha ID */
    geetest_captcha_id?: string;
    /** image 验证码位数（后端保证 6-10，默认 6） */
    image_captcha_length?: number;
}

export interface CaptchaPayload {
    turnstile_token?: string;
    geetest_lot_number?: string;
    geetest_captcha_output?: string;
    geetest_pass_token?: string;
    geetest_gen_time?: string;
    image_captcha_id?: string;
    image_captcha_answer?: string;
}

export const CAPTCHA_FIELD_KEYS = [
    "turnstile_token",
    "geetest_lot_number",
    "geetest_captcha_output",
    "geetest_pass_token",
    "geetest_gen_time",
    "image_captcha_id",
    "image_captcha_answer",
] as const satisfies readonly (keyof CaptchaPayload)[];

/** 从任意请求体里挑出验证码字段（非空字符串才保留），供同源代理转发远端 */
export function pickCaptchaFields(body: unknown): CaptchaPayload {
    const result: CaptchaPayload = {};
    if (!body || typeof body !== "object") return result;
    const record = body as Record<string, unknown>;
    for (const key of CAPTCHA_FIELD_KEYS) {
        const value = record[key];
        if (typeof value === "string" && value.trim()) {
            result[key] = key === "image_captcha_answer" ? value.trim() : value;
        }
    }
    return result;
}

interface Envelope<T> {
    code?: number;
    message?: string;
    data?: T;
}

async function fetchEnvelope<T>(path: string, fallbackMessage: string): Promise<T> {
    const res = await fetch(path, { cache: "no-store" });
    const json = (await res.json().catch(() => null)) as Envelope<T> | null;
    if (!res.ok || !json || (json.code !== undefined && json.code !== 200) || json.data === undefined || json.data === null) {
        throw new Error(json?.message || `${fallbackMessage}（HTTP ${res.status}）`);
    }
    return json.data;
}

function normalizeProvider(value: unknown): CaptchaProvider {
    return value === "turnstile" || value === "geetest" || value === "image" ? value : "none";
}

/** GET /api/public/captcha/config → 当前启用的验证方式与公开配置 */
export async function getCaptchaConfigApi(): Promise<CaptchaConfig> {
    const data = await fetchEnvelope<Partial<CaptchaConfig>>("/api/public/captcha/config", "读取验证码配置失败");
    return { ...data, provider: normalizeProvider(data.provider) };
}

export interface ImageCaptchaData {
    captcha_id: string;
    image_base64: string;
}

/** GET /api/public/captcha/image → 一张新的图形验证码（仅 provider=image 可用） */
export async function getImageCaptchaApi(): Promise<ImageCaptchaData> {
    const data = await fetchEnvelope<Partial<ImageCaptchaData>>("/api/public/captcha/image", "获取图形验证码失败");
    if (!data.captcha_id || !data.image_base64) {
        throw new Error("图形验证码返回数据不完整");
    }
    return { captcha_id: data.captcha_id, image_base64: data.image_base64 };
}
