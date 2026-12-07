import type { Metadata } from "next";
import { BadgeCheck, Crown } from "lucide-react";

import { EmptyState } from "@/components/(blog)/empty-state";
import { getMembershipPlansApi, getMyMembershipApi } from "@/lib/api-shop";
import { generateBlogMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
    return generateBlogMetadata("会员");
}

/** 分 → 元（后端 price / original_price 单位是分） */
function formatPrice(cents: number): string {
    if (!Number.isFinite(cents)) return "—";
    return `¥${(cents / 100).toFixed(2)}`;
}

function formatDate(iso?: string): string {
    if (!iso) return "";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return String(iso);
    return date.toLocaleDateString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit" });
}

export default async function MembershipPage() {
    let plans: Awaited<ReturnType<typeof getMembershipPlansApi>> = [];
    try {
        // 只展示启用中的套餐（status 1 = 启用，2 = 停用；官方后台的切换口径）
        plans = (await getMembershipPlansApi()).filter((plan) => plan.status !== 2);
    } catch {
        // 商城未开启时按空态处理
    }
    const mine = await getMyMembershipApi();

    return (
        <div className="w-full">
            <section className="mb-10">
                <div className="flex items-baseline justify-between gap-4 border-b border-border/70 pb-2 font-mono text-[11px] tabular-nums text-muted-foreground">
                    <span>会员</span>
                    <span>{plans.length} 个套餐</span>
                </div>
                <h1 className="editorial-serif mt-6 text-5xl leading-[1.04] font-bold tracking-tight sm:text-6xl">会员</h1>
                <p className="editorial-serif mt-4 max-w-lg text-[15px] leading-relaxed text-muted-foreground">
                    开通会员后可以看一些只对朋友开放的内容。套餐由站长在后台配置。
                </p>
                <div className="mt-8 border-t-2 border-foreground/85" />
                <div className="mt-1 border-t border-border/70" />
            </section>

            {/* 已登录且有会员记录时，先说「你现在是什么状态」 */}
            {mine?.is_member ? (
                <div className="mb-8 flex flex-wrap items-center gap-2 border border-border/70 bg-muted/40 px-4 py-3 text-sm">
                    <BadgeCheck className="size-4 shrink-0 text-primary" aria-hidden />
                    <span className="font-medium">{mine.plan_name || "会员"}</span>
                    <span className="text-muted-foreground">
                        {mine.expire_time ? `${formatDate(mine.expire_time)} 到期` : ""}
                        {mine.is_expired ? "（已过期）" : ""}
                    </span>
                </div>
            ) : null}

            {plans.length === 0 ? (
                <EmptyState icon={Crown} title="暂无会员套餐" description="后台还没有配置会员套餐，或商城功能未开启。" />
            ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {plans.map((plan) => (
                        <article key={plan.id} className="soft-surface flex flex-col p-5">
                            <h2 className="text-base font-semibold">{plan.name}</h2>
                            <p className="mt-1 line-clamp-2 min-h-[2.5em] text-xs leading-relaxed text-muted-foreground">
                                {plan.description || ""}
                            </p>
                            <div className="mt-4 flex items-baseline gap-2">
                                <span className="font-mono text-2xl font-semibold tabular-nums">{formatPrice(plan.price)}</span>
                                {plan.original_price && plan.original_price > plan.price ? (
                                    <span className="font-mono text-xs text-muted-foreground line-through tabular-nums">
                                        {formatPrice(plan.original_price)}
                                    </span>
                                ) : null}
                            </div>
                            <div className="mt-1 text-[11px] text-muted-foreground">有效期 {plan.duration_days} 天</div>
                            {/*
                              购买按钮先禁用：下单 / 支付接口还没接（下单路径未知、线上支付全未配置）。
                              等这两块打通再开按钮，避免给出一个点了报错的入口。
                            */}
                            <button
                                type="button"
                                disabled
                                title="在线购买尚未接入"
                                className="mt-4 border border-border px-3 py-2 text-xs text-muted-foreground disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                暂未开放在线开通
                            </button>
                        </article>
                    ))}
                </div>
            )}
        </div>
    );
}
