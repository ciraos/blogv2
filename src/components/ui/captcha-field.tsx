"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Loader2, RefreshCw } from "lucide-react";

import { Input } from "@/components/ui/input";
import {
    getCaptchaConfigApi,
    getImageCaptchaApi,
    type CaptchaConfig,
    type CaptchaPayload,
} from "@/lib/captcha";

interface TurnstileApi {
    render: (container: HTMLElement, options: Record<string, unknown>) => string;
    remove: (widgetId: string) => void;
}

interface GeetestValidateResult {
    lot_number: string;
    captcha_output: string;
    pass_token: string;
    gen_time: string;
}

interface GeetestInstance {
    appendTo: (container: HTMLElement) => void;
    onSuccess: (callback: () => void) => void;
    getValidate?: () => GeetestValidateResult | null;
}

declare global {
    interface Window {
        turnstile?: TurnstileApi;
        initGeetest4?: (config: Record<string, unknown>, callback: (captcha: GeetestInstance) => void) => void;
    }
}

const TURNSTILE_SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const GEETEST_SCRIPT = "https://static.geetest.com/v4/gt4.js";

const scriptPromises = new Map<string, Promise<void>>();

/** 按 src 加载一次外部脚本（Turnstile / GeeTest），之后复用同一个 Promise */
function loadScript(src: string): Promise<void> {
    const cached = scriptPromises.get(src);
    if (cached) return cached;

    const promise = new Promise<void>((resolve, reject) => {
        const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
        if (existing) {
            if (existing.dataset.loaded === "1") {
                resolve();
                return;
            }
            existing.addEventListener("load", () => resolve(), { once: true });
            existing.addEventListener("error", () => reject(new Error("script load failed")), { once: true });
            return;
        }
        const script = document.createElement("script");
        script.src = src;
        script.async = true;
        script.defer = true;
        script.onload = () => {
            script.dataset.loaded = "1";
            resolve();
        };
        script.onerror = () => reject(new Error("script load failed"));
        document.head.appendChild(script);
    });
    scriptPromises.set(src, promise);
    return promise;
}

function ImageCaptcha({
    length,
    onChange,
}: {
    length: number;
    onChange: (payload: CaptchaPayload) => void;
}) {
    const [image, setImage] = useState<{ id: string; src: string } | null>(null);
    const [answer, setAnswer] = useState("");
    const [failed, setFailed] = useState(false);
    const [reload, setReload] = useState(0);
    const onChangeRef = useRef(onChange);

    useEffect(() => {
        onChangeRef.current = onChange;
    });

    useEffect(() => {
        let cancelled = false;
        getImageCaptchaApi()
            .then((data) => {
                if (cancelled) return;
                const src = data.image_base64.startsWith("data:")
                    ? data.image_base64
                    : `data:image/png;base64,${data.image_base64}`;
                setImage({ id: data.captcha_id, src });
                setFailed(false);
                onChangeRef.current({ image_captcha_id: data.captcha_id, image_captcha_answer: "" });
            })
            .catch(() => {
                if (!cancelled) setFailed(true);
            });
        return () => {
            cancelled = true;
        };
    }, [reload]);

    function refresh() {
        setAnswer("");
        setImage(null);
        setFailed(false);
        setReload((value) => value + 1);
    }

    function handleAnswer(value: string) {
        const digits = value.replace(/\D/g, "").slice(0, length);
        setAnswer(digits);
        onChange({ image_captcha_id: image?.id ?? "", image_captcha_answer: digits });
    }

    return (
        <div className="space-y-1.5">
            <span className="block text-xs text-muted-foreground">图形验证码</span>
            <div className="flex items-center gap-2">
                <Input
                    value={answer}
                    onChange={(event) => handleAnswer(event.target.value)}
                    placeholder={`请输入 ${length} 位验证码`}
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={length}
                    disabled={!image}
                    aria-label="图形验证码"
                    className="h-10 flex-1"
                />
                <button
                    type="button"
                    onClick={refresh}
                    title="点击刷新验证码"
                    aria-label="刷新验证码"
                    className="flex h-10 w-28 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-white"
                >
                    {image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={image.src} alt="图形验证码" className="h-full w-full object-contain" />
                    ) : failed ? (
                        <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                            <RefreshCw className="size-3.5" aria-hidden />
                            点击重试
                        </span>
                    ) : (
                        <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden />
                    )}
                </button>
            </div>
            {failed && (
                <p className="text-xs text-destructive">验证码图片加载失败，请点击图片重试。</p>
            )}
        </div>
    );
}

function TurnstileCaptcha({
    siteKey,
    onChange,
}: {
    siteKey: string;
    onChange: (payload: CaptchaPayload) => void;
}) {
    const containerRef = useRef<HTMLDivElement>(null);
    const onChangeRef = useRef(onChange);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        onChangeRef.current = onChange;
    });

    useEffect(() => {
        if (!siteKey) return;
        let cancelled = false;
        let widgetId: string | undefined;
        loadScript(TURNSTILE_SCRIPT)
            .then(() => {
                if (cancelled) return;
                if (!containerRef.current || !window.turnstile) {
                    setFailed(true);
                    return;
                }
                widgetId = window.turnstile.render(containerRef.current, {
                    sitekey: siteKey,
                    callback: (token: string) => onChangeRef.current({ turnstile_token: token }),
                    "expired-callback": () => onChangeRef.current({}),
                    "error-callback": () => onChangeRef.current({}),
                });
            })
            .catch(() => {
                if (!cancelled) setFailed(true);
            });
        return () => {
            cancelled = true;
            if (widgetId && window.turnstile) {
                try {
                    window.turnstile.remove(widgetId);
                } catch {
                    // 脚本被卸载时忽略
                }
            }
        };
    }, [siteKey]);

    if (!siteKey) {
        return <p className="text-xs text-destructive">未配置 Turnstile Site Key，无法完成人机验证。</p>;
    }
    if (failed) {
        return <p className="text-xs text-destructive">人机验证加载失败，请刷新页面后重试。</p>;
    }
    return <div ref={containerRef} className="min-h-16" />;
}

function GeetestCaptcha({
    captchaId,
    onChange,
}: {
    captchaId: string;
    onChange: (payload: CaptchaPayload) => void;
}) {
    const containerRef = useRef<HTMLDivElement>(null);
    const onChangeRef = useRef(onChange);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        onChangeRef.current = onChange;
    });

    useEffect(() => {
        if (!captchaId) return;
        let cancelled = false;
        loadScript(GEETEST_SCRIPT)
            .then(() => {
                if (cancelled) return;
                if (!containerRef.current || typeof window.initGeetest4 !== "function") {
                    setFailed(true);
                    return;
                }
                window.initGeetest4(
                    { captchaId, product: "bind", nativeButton: { width: "100%" } },
                    (captcha) => {
                        if (cancelled || !containerRef.current) return;
                        captcha.appendTo(containerRef.current);
                        captcha.onSuccess(() => {
                            const result = captcha.getValidate?.();
                            if (!result) return;
                            onChangeRef.current({
                                geetest_lot_number: result.lot_number,
                                geetest_captcha_output: result.captcha_output,
                                geetest_pass_token: result.pass_token,
                                geetest_gen_time: result.gen_time,
                            });
                        });
                    }
                );
            })
            .catch(() => {
                if (!cancelled) setFailed(true);
            });
        return () => {
            cancelled = true;
        };
    }, [captchaId]);

    if (!captchaId) {
        return <p className="text-xs text-destructive">未配置极验 Captcha ID，无法完成人机验证。</p>;
    }
    if (failed) {
        return <p className="text-xs text-destructive">人机验证加载失败，请刷新页面后重试。</p>;
    }
    return <div ref={containerRef} className="w-full" />;
}

export function CaptchaField({
    config,
    onChange,
}: {
    config: CaptchaConfig | null;
    onChange: (payload: CaptchaPayload) => void;
}) {
    if (!config || config.provider === "none") return null;
    if (config.provider === "image") {
        return <ImageCaptcha length={config.image_captcha_length || 6} onChange={onChange} />;
    }
    if (config.provider === "turnstile") {
        return <TurnstileCaptcha siteKey={config.turnstile_site_key?.trim() || ""} onChange={onChange} />;
    }
    if (config.provider === "geetest") {
        return <GeetestCaptcha captchaId={config.geetest_captcha_id?.trim() || ""} onChange={onChange} />;
    }
    return null;
}

export interface UseCaptchaResult {
    /** null = 配置还没加载完 */
    config: CaptchaConfig | null;
    payload: CaptchaPayload;
    /** 校验是否已填写/完成验证码；返回错误文案或 null */
    validate: () => string | null;
    /** 重置并刷新验证码（图形验证码失败后必须换一张） */
    reset: () => void;
    /** 渲染到表单里的控件（none / 加载中时为 null） */
    element: ReactNode;
    /** 当前是否启用了验证码 */
    enabled: boolean;
}

/**
 * 表单共用的验证码 hook：拉取配置、按方式渲染控件并维护提交字段。
 * `enabled=false` 时（如弹窗还没打开）不拉配置，适合放在常驻客户端组件里。
 */
export function useCaptcha(enabled = true): UseCaptchaResult {
    const [config, setConfig] = useState<CaptchaConfig | null>(null);
    const [payload, setPayload] = useState<CaptchaPayload>({});
    const [version, setVersion] = useState(0);

    useEffect(() => {
        if (!enabled) return;
        let cancelled = false;
        getCaptchaConfigApi()
            .then((cfg) => {
                if (!cancelled) setConfig(cfg);
            })
            .catch(() => {
                // 配置接口失败时按「未启用」处理，交给后端兜底报错，不阻塞表单渲染
                if (!cancelled) setConfig({ provider: "none" });
            });
        return () => {
            cancelled = true;
        };
    }, [enabled]);

    const reset = useCallback(() => {
        setPayload({});
        setVersion((value) => value + 1);
    }, []);

    const validate = useCallback((): string | null => {
        if (!enabled) return null;
        if (!config) return "验证码加载中，请稍候再试";
        switch (config.provider) {
            case "none":
                return null;
            case "image":
                if (!payload.image_captcha_id) return "图形验证码加载中，请稍候再试";
                if (!payload.image_captcha_answer?.trim()) return "请输入图形验证码";
                return null;
            case "turnstile":
                return payload.turnstile_token ? null : "请完成人机验证";
            case "geetest":
                return payload.geetest_lot_number &&
                    payload.geetest_captcha_output &&
                    payload.geetest_pass_token &&
                    payload.geetest_gen_time
                    ? null
                    : "请完成人机验证";
            default:
                return "当前验证方式暂不支持";
        }
    }, [enabled, config, payload]);

    const active = enabled && !!config && config.provider !== "none";
    const element = active ? <CaptchaField key={version} config={config} onChange={setPayload} /> : null;

    return { config, payload, validate, reset, element, enabled: active };
}
