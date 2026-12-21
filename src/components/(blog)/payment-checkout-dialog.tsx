"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    createMembershipOrderApi,
    createProductOrderApi,
    getPaymentOrderStatusApi,
    getPaymentStatusApi,
    type PaymentOrderResult,
} from "@/lib/api-shop";
import {
    filterStorefrontProviders,
    formatPriceCents,
    PAYMENT_PROVIDER_LABELS,
    resolvePaymentQrSrc,
} from "@/lib/payment-ui";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface CheckoutItem {
    name: string;
    subtitle?: string;
    /** 单位：分 */
    price: number;
    imageUrl?: string | null;
}

export type CheckoutKind = "membership" | "product";

export interface PaymentCheckoutDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** "membership" → 会员下单接口；"product" → 商品下单接口 */
    kind: CheckoutKind;
    /** 下单目标 id（会员为 plan_id，商品为 variant_id） */
    targetId: string | number;
    item: CheckoutItem;
    title: string;
    /** 商品购买始终显示联系邮箱；会员开通默认用登录邮箱（拿不到时也显示输入框） */
    requireEmail?: boolean;
    initialEmail?: string;
    onSuccess?: () => void;
    successMessage?: string;
}

type NoticeType = "success" | "error" | "warning";
interface Notice {
    type: NoticeType;
    title: string;
    description?: string;
}

type Phase = "form" | "paying" | "success" | "failed";

const NOTICE_STYLES: Record<NoticeType, string> = {
    success: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    error: "border-destructive/40 bg-destructive/10 text-destructive",
    warning: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400",
};

export function PaymentCheckoutDialog({
    open,
    onOpenChange,
    kind,
    targetId,
    item,
    title,
    requireEmail = false,
    initialEmail = "",
    onSuccess,
    successMessage = "支付成功！",
}: PaymentCheckoutDialogProps) {
    const presetEmail = initialEmail.trim();
    const isValidPreset = EMAIL_RE.test(presetEmail);
    // 商品购买强制显示邮箱；会员购买默认用登录邮箱，拿不到（或格式不合法）时才要求手填
    const showEmailInput = requireEmail || !isValidPreset;

    const [providers, setProviders] = useState<string[]>([]);
    const [providersLoading, setProvidersLoading] = useState(true);
    const [provider, setProvider] = useState("");
    const [emailInput, setEmailInput] = useState(isValidPreset ? presetEmail : "");
    const [emailError, setEmailError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [phase, setPhase] = useState<Phase>("form");
    const [order, setOrder] = useState<PaymentOrderResult | null>(null);
    const [qrSrc, setQrSrc] = useState("");
    const [payUrl, setPayUrl] = useState("");
    const [notice, setNotice] = useState<Notice | null>(null);
    const [checking, setChecking] = useState(false);
    const [now, setNow] = useState(() => Date.now());

    const onSuccessRef = useRef(onSuccess);
    useEffect(() => {
        onSuccessRef.current = onSuccess;
    });

    // 拉取前台可用支付方式（仅展示支付宝 / 微信支付，与官方一致）
    useEffect(() => {
        let cancelled = false;
        getPaymentStatusApi()
            .then((data) => {
                if (cancelled) return;
                const list = filterStorefrontProviders(data.available_providers);
                setProviders(list);
                if (list.length > 0) {
                    setProvider((current) => (current && list.includes(current) ? current : list[0]));
                }
            })
            .catch(() => {
                if (!cancelled) setProviders([]);
            })
            .finally(() => {
                if (!cancelled) setProvidersLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    // 倒计时每秒刷新
    useEffect(() => {
        if (!order?.expire_time) return;
        const timer = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(timer);
    }, [order?.expire_time]);

    // 轮询支付结果（订单失效 / 成功 / 失败后自动停止）
    const orderNo = order?.order_no;
    const expireTime = order?.expire_time;
    useEffect(() => {
        if (!orderNo || phase !== "paying") return;
        let cancelled = false;
        let timer: number | null = null;
        let attempts = 0;

        const markSuccess = () => {
            setPhase("success");
            setNotice({ type: "success", title: "支付成功！", description: successMessage });
            onSuccessRef.current?.();
        };

        const check = async () => {
            if (cancelled) return;
            try {
                const status = await getPaymentOrderStatusApi(orderNo);
                if (cancelled) return;
                const value = status.payment_status;
                if (value === "SUCCESS") {
                    markSuccess();
                    return;
                }
                if (value === "FAILED" || value === "CANCELLED" || value === "EXPIRED") {
                    setPhase("failed");
                    setNotice({
                        type: "error",
                        title: "订单已失效",
                        description: "此订单已过期或支付失败，请重新创建订单。",
                    });
                    return;
                }
                if (expireTime && new Date(expireTime).getTime() <= Date.now()) {
                    setPhase("failed");
                    setNotice({
                        type: "warning",
                        title: "订单已过期",
                        description: "订单已过期，请重新创建订单。",
                    });
                    return;
                }
            } catch {
                // 网络抖动：继续重试
            }
            attempts += 1;
            if (attempts >= 40) {
                setNotice({
                    type: "warning",
                    title: "轮询超时",
                    description: "长时间未检测到支付状态变化，请点击「我已完成支付」手动检查。",
                });
                return;
            }
            if (!cancelled) {
                timer = window.setTimeout(check, attempts < 10 ? 2000 : attempts < 20 ? 3000 : 5000);
            }
        };

        timer = window.setTimeout(check, 3000);
        return () => {
            cancelled = true;
            if (timer !== null) window.clearTimeout(timer);
        };
    }, [orderNo, expireTime, phase, successMessage]);

    function resetOrder() {
        setOrder(null);
        setQrSrc("");
        setPayUrl("");
        setNotice(null);
        setPhase("form");
        setNow(Date.now());
    }

    async function handleSubmit() {
        setNotice(null);
        const email = showEmailInput ? emailInput.trim() : presetEmail;
        if (!EMAIL_RE.test(email)) {
            setEmailError("请输入正确的邮箱地址");
            return;
        }
        setEmailError("");
        if (!provider || providers.length === 0 || !providers.includes(provider)) {
            setNotice({ type: "warning", title: "当前支付方式不可用", description: "请选择可用的支付方式。" });
            return;
        }

        setSubmitting(true);
        try {
            const created =
                kind === "membership"
                    ? await createMembershipOrderApi({
                          plan_id: String(targetId),
                          payment_provider: provider,
                          user_email: email,
                      })
                    : await createProductOrderApi({
                          variant_id: targetId,
                          payment_provider: provider,
                          user_email: email,
                      });
            if (!created?.order_no) throw new Error("创建订单失败");
            setOrder(created);
            setNow(Date.now());
            setQrSrc("");
            setPayUrl("");
            setPhase("paying");

            const rawQr = created.payment_result?.qr_code;
            const url = created.payment_result?.payment_url;
            if (rawQr) {
                try {
                    setQrSrc(await resolvePaymentQrSrc(rawQr));
                } catch {
                    setNotice({
                        type: "error",
                        title: "二维码生成失败",
                        description: "无法生成支付二维码，请稍后重试。",
                    });
                }
            } else if (url) {
                setPayUrl(url);
                window.open(url, "_blank", "noopener,noreferrer");
            }
        } catch (error) {
            setNotice({
                type: "error",
                title: "创建订单失败",
                description: error instanceof Error ? error.message : "请稍后重试",
            });
        } finally {
            setSubmitting(false);
        }
    }

    async function handleManualCheck() {
        if (!order?.order_no) return;
        setChecking(true);
        try {
            const status = await getPaymentOrderStatusApi(order.order_no);
            if (status.payment_status === "SUCCESS") {
                setPhase("success");
                setNotice({ type: "success", title: "支付成功！", description: successMessage });
                onSuccessRef.current?.();
            } else if (
                status.payment_status === "FAILED" ||
                status.payment_status === "CANCELLED" ||
                status.payment_status === "EXPIRED"
            ) {
                setPhase("failed");
                setNotice({ type: "error", title: "订单已失效", description: "请重新创建订单。" });
            } else {
                toast.warning("订单尚未支付，请完成支付后再试");
            }
        } catch {
            toast.error("检查支付状态失败");
        } finally {
            setChecking(false);
        }
    }

    const expireMs = order?.expire_time ? new Date(order.expire_time).getTime() - now : null;
    const countdown =
        expireMs === null
            ? ""
            : expireMs <= 0
              ? "已过期"
              : `${Math.floor(expireMs / 60000)}:${String(Math.floor((expireMs % 60000) / 1000)).padStart(2, "0")}`;
    const hasQr = Boolean(order?.payment_result?.qr_code);
    const showPayInfo = phase === "paying" && !!order;

    return (
        <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
            <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay className="fixed inset-0 z-60 bg-black/50 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
                <DialogPrimitive.Content
                    data-slot="payment-checkout-dialog"
                    className="fixed top-1/2 left-1/2 z-60 max-h-[88vh] w-[min(94vw,27rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto soft-surface p-5 text-card-foreground data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
                >
                    <DialogPrimitive.Title className="text-base font-semibold">
                        {order ? "完成支付" : title}
                    </DialogPrimitive.Title>
                    <DialogPrimitive.Description className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        支付完成后会自动确认，也可以手动点「我已完成支付」检查。
                    </DialogPrimitive.Description>

                    <div className="mt-4 flex items-center gap-3 rounded-lg border border-border/60 bg-muted/30 p-3">
                        {item.imageUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                                src={item.imageUrl}
                                alt={item.name}
                                className="size-12 shrink-0 rounded-md border border-border/60 object-cover"
                            />
                        )}
                        <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-medium">{item.name}</div>
                            {item.subtitle && (
                                <div className="truncate text-xs text-muted-foreground">{item.subtitle}</div>
                            )}
                        </div>
                        <span className="shrink-0 font-mono text-base font-semibold tabular-nums text-primary">
                            {formatPriceCents(item.price)}
                        </span>
                    </div>

                    {phase === "form" && (
                        <div className="mt-4 space-y-4">
                            <div>
                                <div className="mb-1.5 text-xs font-medium text-muted-foreground">支付方式</div>
                                {providersLoading ? (
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                        <Loader2 className="size-3.5 animate-spin" aria-hidden />
                                        正在读取支付方式…
                                    </div>
                                ) : providers.length > 0 ? (
                                    <div className="flex flex-wrap gap-2">
                                        {providers.map((value) => (
                                            <button
                                                key={value}
                                                type="button"
                                                onClick={() => setProvider(value)}
                                                className={`rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                                                    provider === value
                                                        ? "border-primary bg-primary/10 text-primary"
                                                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                                                }`}
                                            >
                                                {PAYMENT_PROVIDER_LABELS[value] || value}
                                            </button>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
                                        暂无可用的支付方式，请联系管理员在后台配置支付。
                                    </p>
                                )}
                            </div>

                            {showEmailInput && (
                                <label className="block">
                                    <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
                                        联系邮箱
                                    </span>
                                    <Input
                                        type="email"
                                        value={emailInput}
                                        onChange={(event) => setEmailInput(event.target.value)}
                                        placeholder="用于接收购买凭证和商品内容"
                                        className="h-10"
                                    />
                                    {emailError && <span className="mt-1 block text-xs text-destructive">{emailError}</span>}
                                </label>
                            )}
                        </div>
                    )}

                    {showPayInfo && order && (
                        <div className="mt-4 space-y-3">
                            <div className="text-center text-sm">
                                请使用{" "}
                                <strong>{PAYMENT_PROVIDER_LABELS[provider] || provider}</strong>
                                {hasQr || !payUrl ? " 扫码支付" : " 完成支付"}
                            </div>
                            {hasQr ? (
                                <div className="flex justify-center rounded-lg border border-border/60 bg-white p-3">
                                    {qrSrc ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img src={qrSrc} alt="支付二维码" className="size-48 object-contain" />
                                    ) : (
                                        <div className="flex size-48 items-center justify-center text-xs text-muted-foreground">
                                            正在生成二维码…
                                        </div>
                                    )}
                                </div>
                            ) : payUrl ? (
                                <div className="rounded-lg border border-border/60 bg-muted/30 p-3 text-center text-xs leading-relaxed text-muted-foreground">
                                    支付页面已在新窗口打开，完成支付后请回到这里点击「我已完成支付」。
                                    <div className="mt-1.5">
                                        <a
                                            href={payUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                                        >
                                            点击重新打开
                                            <ExternalLink className="size-3" aria-hidden />
                                        </a>
                                    </div>
                                </div>
                            ) : (
                                <div className="rounded-lg border border-border/60 bg-muted/30 p-3 text-center text-xs text-muted-foreground">
                                    支付渠道没有返回二维码或支付链接，请稍后点击「我已完成支付」检查，或关闭后重新下单。
                                </div>
                            )}
                            {countdown && (
                                <div className="text-center text-xs text-muted-foreground">
                                    订单将在 <span className="font-mono tabular-nums">{countdown}</span> 内失效
                                </div>
                            )}
                        </div>
                    )}

                    {notice && (
                        <div className={`mt-4 rounded-lg border px-3 py-2 text-xs leading-relaxed ${NOTICE_STYLES[notice.type]}`}>
                            <div className="font-medium">{notice.title}</div>
                            {notice.description && <div className="mt-0.5">{notice.description}</div>}
                        </div>
                    )}

                    <div className="mt-5 flex justify-end gap-2">
                        {phase === "form" && (
                            <>
                                <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                                    取消
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    disabled={submitting || providersLoading || providers.length === 0 || !provider}
                                    onClick={handleSubmit}
                                >
                                    {submitting ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
                                    确认支付 {formatPriceCents(item.price)}
                                </Button>
                            </>
                        )}

                        {phase === "paying" && (
                            <>
                                <Button type="button" variant="outline" size="sm" onClick={resetOrder}>
                                    重新选择
                                </Button>
                                <Button type="button" size="sm" disabled={checking} onClick={handleManualCheck}>
                                    {checking ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
                                    我已完成支付
                                </Button>
                            </>
                        )}

                        {phase === "failed" && (
                            <>
                                <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                                    关闭
                                </Button>
                                <Button type="button" size="sm" onClick={resetOrder}>
                                    重新下单
                                </Button>
                            </>
                        )}

                        {phase === "success" && (
                            <Button type="button" size="sm" onClick={() => onOpenChange(false)}>
                                完成
                            </Button>
                        )}
                    </div>
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}
