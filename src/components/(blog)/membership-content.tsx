"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Crown } from "lucide-react";

import { EmptyState } from "@/components/(blog)/empty-state";
import { PaymentCheckoutDialog } from "@/components/(blog)/payment-checkout-dialog";
import { getMyMembershipApi, type MyMembership } from "@/lib/api-shop";
import { formatPriceCents } from "@/lib/payment-ui";
import type { MembershipPlan } from "@/lib/api-membership";

function formatDate(iso?: string): string {
    if (!iso) return "";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return String(iso);
    return date.toLocaleDateString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit" });
}

/**
 * 会员页主体（客户端）：当前会员状态 + 套餐列表 + 在线开通弹窗。
 *
 * 下单链路（与官方前端一致）：
 *   1. GET /api/public/payment/status 取前台可用支付方式（只展示支付宝 / 微信支付）
 *   2. POST /api/user/membership/order { plan_id, payment_provider, user_email }
 *   3. 返回 payment_result.qr_code / payment_url，前端展示二维码或打开支付页并轮询订单状态
 *   4. GET /api/public/payment/order/{order_no} → payment_status=SUCCESS 后刷新会员信息
 */
export function MembershipContent({
    plans,
    loggedIn = false,
    initialEmail = "",
    initialMembership = null,
}: {
    plans: MembershipPlan[];
    loggedIn?: boolean;
    initialEmail?: string;
    initialMembership?: MyMembership | null;
}) {
    const [membership, setMembership] = useState<MyMembership | null>(initialMembership);
    const [refreshKey, setRefreshKey] = useState(0);
    const [checkoutPlan, setCheckoutPlan] = useState<MembershipPlan | null>(null);

    useEffect(() => {
        if (refreshKey === 0 || !loggedIn) return;
        let cancelled = false;
        getMyMembershipApi().then((data) => {
            if (!cancelled) setMembership(data);
        });
        return () => {
            cancelled = true;
        };
    }, [refreshKey, loggedIn]);

    const active =
        (membership?.is_member === true || membership?.is_active === true) &&
        membership?.is_expired !== true
            ? membership
            : null;

    return (
        <>
            {/* 当前会员状态 */}
            {active && (
                <div className="mb-8 flex flex-wrap items-center gap-2 border border-border/70 bg-muted/40 px-4 py-3 text-sm">
                    <BadgeCheck className="size-4 shrink-0 text-primary" aria-hidden />
                    <span className="font-medium">
                        {active.plan_name || active.level_name || "会员"}
                    </span>
                    <span className="text-muted-foreground">
                        {active.expire_time ? `${formatDate(active.expire_time)} 到期` : ""}
                        {active.is_expired ? "（已过期）" : ""}
                    </span>
                    {active.level_rank != null && (
                        <span className="text-xs text-muted-foreground">
                            · 等级 {active.level_rank}
                        </span>
                    )}
                </div>
            )}

            {plans.length === 0 ? (
                <EmptyState
                    icon={Crown}
                    title="暂无会员套餐"
                    description="后台还没有配置会员套餐，或商城功能未开启。"
                />
            ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {plans.map((plan) => (
                        <article key={plan.id} className="soft-surface flex flex-col p-5">
                            <h2 className="text-base font-semibold">{plan.name}</h2>
                            <p className="mt-1 line-clamp-2 min-h-[2.5em] text-xs leading-relaxed text-muted-foreground">
                                {plan.description || ""}
                            </p>
                            <div className="mt-4 flex items-baseline gap-2">
                                <span className="font-mono text-2xl font-semibold tabular-nums">
                                    {formatPriceCents(plan.price)}
                                </span>
                                {plan.original_price && plan.original_price > plan.price ? (
                                    <span className="font-mono text-xs text-muted-foreground line-through tabular-nums">
                                        {formatPriceCents(plan.original_price)}
                                    </span>
                                ) : null}
                            </div>
                            <div className="mt-1 text-[11px] text-muted-foreground">
                                有效期 {plan.duration_days} 天
                            </div>

                            {loggedIn ? (
                                <button
                                    type="button"
                                    onClick={() => setCheckoutPlan(plan)}
                                    className="mt-4 inline-flex items-center justify-center gap-1.5 bg-primary px-3 py-2 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
                                >
                                    <Crown className="size-3.5" aria-hidden />
                                    {active ? "立即续费" : "立即开通"}
                                </button>
                            ) : (
                                <Link
                                    href="/login"
                                    className="mt-4 inline-flex items-center justify-center gap-1.5 border border-border px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
                                >
                                    登录后开通
                                </Link>
                            )}
                        </article>
                    ))}
                </div>
            )}

            {checkoutPlan && (
                <PaymentCheckoutDialog
                    open
                    onOpenChange={(open) => {
                        if (!open) setCheckoutPlan(null);
                    }}
                    kind="membership"
                    targetId={checkoutPlan.id}
                    item={{
                        name: checkoutPlan.name,
                        subtitle: `有效期 ${checkoutPlan.duration_days} 天`,
                        price: checkoutPlan.price,
                    }}
                    title="开通会员"
                    initialEmail={initialEmail}
                    successMessage="支付成功，会员已开通"
                    onSuccess={() => setRefreshKey((value) => value + 1)}
                />
            )}
        </>
    );
}
