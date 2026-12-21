"use client";

import { useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Check, Copy, Loader2, Search } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { recoverProductOrderApi, type RecoverOrderResult } from "@/lib/api-shop";
import { formatPriceCents } from "@/lib/payment-ui";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const STATUS_META: Record<string, { text: string; className: string }> = {
    SUCCESS: { text: "支付成功", className: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
    PENDING: { text: "待支付", className: "bg-amber-500/10 text-amber-600 dark:text-amber-400" },
    FAILED: { text: "支付失败", className: "bg-destructive/10 text-destructive" },
    CANCELLED: { text: "已取消", className: "bg-muted text-muted-foreground" },
    EXPIRED: { text: "已过期", className: "bg-muted text-muted-foreground" },
};

function formatTime(iso?: string): string {
    if (!iso) return "—";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toLocaleString("zh-CN", { hour12: false });
}

function OrderRecoverDialog({
    open,
    onOpenChange,
    defaultEmail = "",
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    defaultEmail?: string;
}) {
    const [tradeNo, setTradeNo] = useState("");
    const [email, setEmail] = useState(defaultEmail);
    const [tradeError, setTradeError] = useState("");
    const [emailError, setEmailError] = useState("");
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<RecoverOrderResult | null>(null);
    const [copied, setCopied] = useState(false);

    function validate(): boolean {
        let ok = true;
        if (!tradeNo.trim()) {
            setTradeError("请输入第三方交易号");
            ok = false;
        } else {
            setTradeError("");
        }
        if (!email.trim()) {
            setEmailError("请输入邮箱地址");
            ok = false;
        } else if (!EMAIL_RE.test(email.trim())) {
            setEmailError("请输入正确的邮箱格式");
            ok = false;
        } else {
            setEmailError("");
        }
        return ok;
    }

    async function handleSubmit() {
        if (!validate()) return;
        setLoading(true);
        try {
            const data = await recoverProductOrderApi({ trade_no: tradeNo.trim(), email: email.trim() });
            setResult(data);
            setCopied(false);
            toast.success("订单找回成功");
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "订单查询失败，请检查信息是否正确");
        } finally {
            setLoading(false);
        }
    }

    async function copyDelivery() {
        const content = typeof result?.delivery_content === "string" ? result.delivery_content : "";
        if (!content) return;
        try {
            await navigator.clipboard.writeText(content);
            setCopied(true);
            toast.success("已复制到剪贴板");
        } catch {
            toast.error("复制失败，请手动复制");
        }
    }

    function resetQuery() {
        setResult(null);
        setTradeNo("");
        setEmail(defaultEmail);
        setTradeError("");
        setEmailError("");
        setCopied(false);
    }

    const paid = result?.payment_status === "SUCCESS";
    const status = result ? STATUS_META[result.payment_status ?? ""] : null;
    const deliveryContent = typeof result?.delivery_content === "string" ? result.delivery_content : "";

    return (
        <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
            <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay className="fixed inset-0 z-60 bg-black/50 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
                <DialogPrimitive.Content
                    data-slot="order-recover-dialog"
                    className="fixed top-1/2 left-1/2 z-60 max-h-[88vh] w-[min(94vw,28rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto soft-surface p-5 text-card-foreground data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
                >
                    <DialogPrimitive.Title className="text-base font-semibold">订单找回</DialogPrimitive.Title>
                    <DialogPrimitive.Description className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        输入支付时拿到的第三方交易号和下单邮箱，找回订单与发货内容。
                    </DialogPrimitive.Description>

                    {result ? (
                        <div className="mt-4 space-y-4">
                            <div
                                className={`rounded-lg border p-4 ${
                                    paid
                                        ? "border-emerald-500/40 bg-emerald-500/10"
                                        : "border-border/60 bg-muted/30"
                                }`}
                            >
                                <div className="mb-3 flex justify-end">
                                    <span
                                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                            status?.className ?? "bg-muted text-muted-foreground"
                                        }`}
                                    >
                                        {status?.text ?? result.payment_status ?? "未知状态"}
                                    </span>
                                </div>
                                <dl className="space-y-2 text-sm">
                                    {[
                                        ["商品名称", result.product_title || "—", false],
                                        ["规格", result.variant_name || "—", false],
                                        ["订单号", result.order_no || "—", true],
                                        ["交易号", result.trade_no || "—", true],
                                        [
                                            "金额",
                                            typeof result.amount === "number"
                                                ? formatPriceCents(result.amount)
                                                : "—",
                                            true,
                                        ],
                                        ["下单时间", formatTime(result.created_at), false],
                                        ...(result.paid_at ? [["支付时间", formatTime(result.paid_at), false]] : []),
                                    ].map(([label, value, mono]) => (
                                        <div key={String(label)} className="flex items-start justify-between gap-4 border-b border-dashed border-border/60 pb-2 last:border-b-0 last:pb-0">
                                            <dt className="shrink-0 text-xs text-muted-foreground">{label}</dt>
                                            <dd
                                                className={`min-w-0 break-all text-right text-sm ${
                                                    mono ? "font-mono text-xs" : ""
                                                }`}
                                            >
                                                {value}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                            </div>

                            {paid && deliveryContent && (
                                <div>
                                    <div className="mb-1.5 flex items-center justify-between">
                                        <span className="text-xs font-medium text-muted-foreground">发货内容</span>
                                        <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={copyDelivery}>
                                            {copied ? <Check className="size-3" aria-hidden /> : <Copy className="size-3" aria-hidden />}
                                            {copied ? "已复制" : "复制"}
                                        </Button>
                                    </div>
                                    <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-border/60 bg-background p-3 font-mono text-xs leading-relaxed">
                                        {deliveryContent}
                                    </pre>
                                </div>
                            )}

                            {!paid && (
                                <p className="text-xs text-muted-foreground">
                                    订单尚未支付成功，支付完成后重新查询即可看到发货内容。
                                </p>
                            )}

                            <div className="flex justify-end gap-2">
                                <Button type="button" variant="outline" size="sm" onClick={resetQuery}>
                                    查询其他订单
                                </Button>
                                <Button type="button" size="sm" onClick={() => onOpenChange(false)}>
                                    关闭
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <div className="mt-4 space-y-3">
                            <label className="block">
                                <span className="mb-1 block text-xs text-muted-foreground">第三方交易号</span>
                                <Input
                                    value={tradeNo}
                                    onChange={(event) => setTradeNo(event.target.value)}
                                    placeholder="支付平台返回的交易号"
                                    className="h-10"
                                />
                                {tradeError && <span className="mt-1 block text-xs text-destructive">{tradeError}</span>}
                            </label>
                            <label className="block">
                                <span className="mb-1 block text-xs text-muted-foreground">邮箱</span>
                                <Input
                                    type="email"
                                    value={email}
                                    onChange={(event) => setEmail(event.target.value)}
                                    placeholder="下单时填写的邮箱"
                                    className="h-10"
                                />
                                {emailError && <span className="mt-1 block text-xs text-destructive">{emailError}</span>}
                            </label>
                            <div className="flex justify-end gap-2 pt-1">
                                <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                                    取消
                                </Button>
                                <Button type="button" size="sm" disabled={loading} onClick={handleSubmit}>
                                    {loading ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Search className="size-3.5" aria-hidden />}
                                    查询订单
                                </Button>
                            </div>
                        </div>
                    )}
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}

/** 带「订单找回」按钮的入口（商品列表 / 商品详情共用） */
export function OrderRecoverButton({
    defaultEmail = "",
    className = "",
}: {
    defaultEmail?: string;
    className?: string;
}) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <Button
                type="button"
                variant="outline"
                size="sm"
                className={className}
                onClick={() => setOpen(true)}
            >
                <Search className="size-3.5" aria-hidden />
                订单找回
            </Button>
            {open && (
                <OrderRecoverDialog
                    open
                    defaultEmail={defaultEmail}
                    onOpenChange={(next) => {
                        if (!next) setOpen(false);
                    }}
                />
            )}
        </>
    );
}
