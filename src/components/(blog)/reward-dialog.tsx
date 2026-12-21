"use client";

import Link from "next/link";
import { Dialog as DialogPrimitive } from "radix-ui";

import { Button } from "@/components/ui/button";
import { SafeImage } from "@/components/ui/safe-image";

export interface RewardQrItem {
    key: string;
    label: string;
    src: string;
}

export interface RewardDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** post.reward.title */
    title?: string;
    items: RewardQrItem[];
    /** 打赏者名单入口（post.reward.list_button_text / list_button_desc） */
    listLink?: {
        href: string;
        text: string;
        desc?: string;
    } | null;
}

/**
 * 文章底部「打赏作者」弹层：
 * 展示后台 post.reward.* 配置的微信 / 支付宝收款码，点二维码可新标签页查看原图。
 * 视觉与订阅弹窗（subscribe-dialog）保持一致。
 */
export function RewardDialog({ open, onOpenChange, title, items, listLink }: RewardDialogProps) {
    return (
        <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
            <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay className="fixed inset-0 z-60 bg-black/50 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
                <DialogPrimitive.Content
                    data-slot="reward-dialog"
                    className="fixed top-1/2 left-1/2 z-60 w-[min(94vw,26rem)] -translate-x-1/2 -translate-y-1/2 soft-surface p-5 text-card-foreground data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
                >
                    <DialogPrimitive.Title className="text-center text-base font-semibold">
                        {title?.trim() || "感谢你赐予我前进的力量"}
                    </DialogPrimitive.Title>
                    <DialogPrimitive.Description className="mt-2 text-center text-xs leading-relaxed text-muted-foreground">
                        扫码请作者喝杯咖啡，感谢你的支持。
                    </DialogPrimitive.Description>

                    <div
                        className={
                            items.length > 1
                                ? "mt-5 grid grid-cols-2 gap-4"
                                : "mx-auto mt-5 grid w-40 grid-cols-1 gap-4"
                        }
                    >
                        {items.map((item) => (
                            <a
                                key={item.key}
                                href={item.src}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="点击查看大图"
                                className="group flex flex-col items-center gap-2"
                            >
                                <span className="block w-full overflow-hidden rounded-lg border border-border/70 bg-white p-2 transition-transform group-hover:scale-[1.02]">
                                    <SafeImage
                                        src={item.src}
                                        alt={`${item.label}打赏二维码`}
                                        context={`打赏二维码（${item.label}）`}
                                        className="aspect-square w-full object-contain"
                                    />
                                </span>
                                <span className="text-xs font-medium text-muted-foreground">{item.label}</span>
                            </a>
                        ))}
                    </div>

                    {listLink?.text?.trim() && (
                        <Link
                            href={listLink.href}
                            onClick={() => onOpenChange(false)}
                            className="mt-5 block rounded-lg border border-border/60 bg-muted/30 px-4 py-3 text-center transition-colors hover:border-primary/50"
                        >
                            <div className="text-sm font-medium text-foreground">{listLink.text.trim()}</div>
                            {listLink.desc?.trim() && (
                                <div className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                                    {listLink.desc.trim()}
                                </div>
                            )}
                        </Link>
                    )}

                    <div className="mt-5 flex justify-center">
                        <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                            关闭
                        </Button>
                    </div>
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}
