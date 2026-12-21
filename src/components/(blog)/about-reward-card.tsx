"use client";

import { useState } from "react";
import { Coins } from "lucide-react";

import { RewardDialog, type RewardQrItem } from "@/components/(blog)/reward-dialog";
import type { Donation } from "@/types/donations";

export interface AboutRewardConfig {
    /** post.reward.enable */
    enabled: boolean;
    /** post.reward.title */
    title: string;
    wechatLabel: string;
    alipayLabel: string;
    wechatEnable: boolean;
    alipayEnable: boolean;
    /** 已解析的收款码地址 */
    wechatQr: string | null;
    alipayQr: string | null;
}

export interface AboutRewardCardProps {
    /** GET /pro/donations 公开名单 */
    donations: Donation[];
    /** 打赏人数（接口 total；大于列表长度时以接口为准） */
    total: number;
    reward?: AboutRewardConfig | null;
}

function formatAmount(amount: number): string {
    if (!Number.isFinite(amount)) return "0";
    return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
}

function donationDate(item: Donation): string {
    const raw = item.custom_published_at || item.created_at;
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return "";
    return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, "0")}.${String(date.getDate()).padStart(2, "0")}`;
}

function donationTime(item: Donation): number {
    const raw = item.custom_published_at || item.created_at;
    const time = new Date(raw).getTime();
    return Number.isNaN(time) ? 0 : time;
}

/**
 * 关于页「赞赏名单」卡片（对齐官方主题的 RewardCard）：
 * 展示公开打赏记录 + 「打赏支持」入口（复用文章底部的打赏弹层，展示收款码）。
 * 没有打赏记录也没有可用收款码时整块不渲染。
 */
export function AboutRewardCard({ donations, total, reward }: AboutRewardCardProps) {
    const [open, setOpen] = useState(false);

    const items: RewardQrItem[] = [];
    if (reward?.enabled) {
        if (reward.wechatEnable && reward.wechatQr) {
            items.push({ key: "wechat", label: reward.wechatLabel.trim() || "微信", src: reward.wechatQr });
        }
        if (reward.alipayEnable && reward.alipayQr) {
            items.push({ key: "alipay", label: reward.alipayLabel.trim() || "支付宝", src: reward.alipayQr });
        }
    }

    // 只展示标记为「显示」的记录（兼容接口未过滤 status 的情况）
    const visible = donations.filter((item) => item.status !== 2);
    if (visible.length === 0 && items.length === 0) return null;

    const latest = visible.reduce<Donation | null>((acc, item) => {
        if (!acc) return item;
        return donationTime(item) > donationTime(acc) ? item : acc;
    }, null);
    const count = Math.max(total || 0, visible.length);

    return (
        <>
            <div id="reward" className="scroll-mt-24 soft-surface p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <div className="font-mono text-[11px] tabular-nums text-muted-foreground">
                            致谢{count > 0 ? ` · 共 ${count} 人` : ""}
                        </div>
                        <h2 className="editorial-serif mt-1 text-2xl font-bold tracking-tight">赞赏名单</h2>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                            感谢每一份支持，让写作这件事走得更远。
                        </p>
                    </div>
                    {items.length > 0 && (
                        <button
                            type="button"
                            onClick={() => setOpen(true)}
                            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-red-500 px-4 text-sm font-medium text-white transition-opacity hover:opacity-90"
                            aria-label="打赏支持"
                        >
                            <Coins className="size-4" aria-hidden />
                            打赏支持
                        </button>
                    )}
                </div>

                {visible.length > 0 ? (
                    <>
                        <ul className="mt-4 flex flex-wrap gap-2">
                            {visible.map((item) => (
                                <li
                                    key={item.id}
                                    title={donationDate(item) ? `支持时间：${donationDate(item)}` : undefined}
                                    className="flex items-baseline gap-1.5 rounded-md border border-border/60 bg-background/60 px-2.5 py-1.5 text-xs"
                                >
                                    <span className="font-medium text-foreground">{item.name || "匿名"}</span>
                                    <span className="font-mono tabular-nums text-red-500">
                                        ¥{formatAmount(Number(item.amount))}
                                        {item.suffix ?? ""}
                                    </span>
                                </li>
                            ))}
                        </ul>
                        {latest && donationDate(latest) && (
                            <div className="mt-3 text-[11px] text-muted-foreground">
                                最新支持：{donationDate(latest)}
                            </div>
                        )}
                    </>
                ) : (
                    <p className="mt-4 text-xs text-muted-foreground">还没有打赏记录，欢迎成为第一个支持的人。</p>
                )}
            </div>

            <RewardDialog open={open} onOpenChange={setOpen} title={reward?.title} items={items} />
        </>
    );
}
