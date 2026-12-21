"use client";

import { useCallback, useEffect, useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Check, Download, Link2, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { downloadPoster, generatePoster } from "@/lib/poster-generator";

export interface ShareDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** 文章标题 */
    title: string;
    /** 文章链接（相对 / 绝对都可以） */
    url: string;
    /** 文章摘要（分享文案 / 海报简介） */
    description?: string;
    author: string;
    authorAvatar?: string | null;
    siteName?: string;
    siteSubtitle?: string;
    coverImage?: string | null;
    publishDate?: string;
}

/**
 * 文章分享弹窗：
 *  - 左侧是生成的分享海报（标题 / 摘要 / 作者 / 二维码），可下载；
 *  - 右侧复制文章链接、分享到微博 / QQ / QQ 空间，支持时额外给「系统分享」。
 *
 * 海报只在弹窗打开时按需生成（Canvas 在客户端跑），失败不影响复制链接。
 */
export function ShareDialog({
    open,
    onOpenChange,
    title,
    url,
    description,
    author,
    authorAvatar,
    siteName,
    siteSubtitle,
    coverImage,
    publishDate,
}: ShareDialogProps) {
    // 相对链接在初始化时补成完整地址（弹窗关闭时不渲染内容，服务端/客户端不会有水合差异）
    const [resolvedUrl] = useState(() => {
        if (typeof window === "undefined") return url;
        try {
            return new URL(url, window.location.origin).href;
        } catch {
            return url;
        }
    });
    const [poster, setPoster] = useState("");
    const [posterFailed, setPosterFailed] = useState(false);
    const [copied, setCopied] = useState(false);
    const [canNativeShare] = useState(
        () => typeof navigator !== "undefined" && typeof navigator.share === "function"
    );

    // 关闭时清空海报/复制状态（放在事件里而不是 effect 里：effect 内同步 setState 会被 lint 拦）
    const handleOpenChange = useCallback(
        (next: boolean) => {
            if (!next) {
                setPoster("");
                setPosterFailed(false);
                setCopied(false);
            }
            onOpenChange(next);
        },
        [onOpenChange]
    );

    // 打开弹窗后生成海报（组件卸载/关闭时丢弃过期结果）
    useEffect(() => {
        if (!open || !resolvedUrl) return;
        let cancelled = false;
        generatePoster({
            title,
            description,
            author,
            authorAvatar: authorAvatar ?? undefined,
            siteName,
            siteSubtitle,
            articleUrl: resolvedUrl,
            coverImage: coverImage ?? undefined,
            publishDate,
        })
            .then((dataUrl) => {
                if (!cancelled) setPoster(dataUrl);
            })
            .catch(() => {
                if (!cancelled) setPosterFailed(true);
            });
        return () => {
            cancelled = true;
        };
    }, [open, resolvedUrl, title, description, author, authorAvatar, siteName, siteSubtitle, coverImage, publishDate]);

    // 没有海报且还没失败 = 正在生成（不需要额外的 loading state，避免 effect 内同步 setState）
    const generating = open && !poster && !posterFailed;

    const copyLink = useCallback(async () => {
        try {
            let copiedOk = false;
            // 优先 Clipboard API；被浏览器拒绝（权限/非安全上下文）时退回到 execCommand
            if (navigator.clipboard && window.isSecureContext) {
                try {
                    await navigator.clipboard.writeText(resolvedUrl);
                    copiedOk = true;
                } catch {
                    // 落到下面的旧式复制
                }
            }
            if (!copiedOk) {
                const textarea = document.createElement("textarea");
                textarea.value = resolvedUrl;
                textarea.setAttribute("readonly", "");
                textarea.style.position = "fixed";
                textarea.style.opacity = "0";
                document.body.appendChild(textarea);
                textarea.focus();
                textarea.select();
                copiedOk = document.execCommand("copy");
                document.body.removeChild(textarea);
            }
            if (!copiedOk) throw new Error("copy failed");
            setCopied(true);
            toast.success("链接已复制到剪贴板");
        } catch {
            toast.error("复制失败，请手动选中链接复制");
        }
    }, [resolvedUrl]);

    const handleNativeShare = useCallback(async () => {
        if (typeof navigator.share !== "function") return;
        try {
            await navigator.share({ title, text: description || undefined, url: resolvedUrl });
        } catch (error) {
            if ((error as DOMException | undefined)?.name === "AbortError") return;
            toast.error("系统分享不可用，可复制链接后分享");
        }
    }, [title, description, resolvedUrl]);

    const handleDownload = useCallback(() => {
        if (!poster) return;
        const safeTitle = (title || "文章").replace(/[\\/:*?"<>|]/g, "_").slice(0, 60);
        downloadPoster(poster, `${safeTitle}_分享海报.png`);
    }, [poster, title]);

    const summary = description || "";
    const targets = [
        {
            key: "weibo",
            label: "微博",
            href: `https://service.weibo.com/share/share.php?url=${encodeURIComponent(resolvedUrl)}&title=${encodeURIComponent(title)}`,
        },
        {
            key: "qq",
            label: "QQ 好友",
            href: `https://connect.qq.com/widget/shareqq/index.html?url=${encodeURIComponent(resolvedUrl)}&title=${encodeURIComponent(title)}&summary=${encodeURIComponent(summary)}`,
        },
        {
            key: "qzone",
            label: "QQ 空间",
            href: `https://sns.qzone.qq.com/cgi-bin/qzshare/cgi_qzshare_onekey?url=${encodeURIComponent(resolvedUrl)}&title=${encodeURIComponent(title)}&summary=${encodeURIComponent(summary)}`,
        },
    ];

    return (
        <DialogPrimitive.Root open={open} onOpenChange={handleOpenChange}>
            <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay className="fixed inset-0 z-60 bg-black/50 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
                <DialogPrimitive.Content
                    data-slot="share-dialog"
                    className="fixed top-1/2 left-1/2 z-60 max-h-[88vh] w-[min(94vw,48rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto soft-surface p-5 text-card-foreground data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
                >
                    <DialogPrimitive.Title className="text-base font-semibold">分享这篇文章</DialogPrimitive.Title>
                    <DialogPrimitive.Description className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        复制链接，或把海报保存下来发给朋友。
                    </DialogPrimitive.Description>

                    <div className="mt-4 grid gap-5 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
                        {/* 海报预览 */}
                        <div className="flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-lg border border-border/60 bg-muted/30">
                            {generating ? (
                                <div className="flex flex-col items-center gap-2 text-xs text-muted-foreground">
                                    <Loader2 className="size-5 animate-spin" aria-hidden />
                                    正在生成海报…
                                </div>
                            ) : poster ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={poster} alt="分享海报" className="size-full object-contain" />
                            ) : (
                                <div className="px-4 text-center text-xs leading-relaxed text-muted-foreground">
                                    {posterFailed ? "海报生成失败，可复制链接分享。" : "暂无海报"}
                                </div>
                            )}
                        </div>

                        {/* 操作区 */}
                        <div className="flex flex-col gap-4">
                            <div>
                                <div className="mb-1.5 text-xs font-medium text-muted-foreground">文章链接</div>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        readOnly
                                        value={resolvedUrl}
                                        aria-label="文章链接"
                                        onFocus={(event) => event.currentTarget.select()}
                                        className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-3 text-xs outline-none transition-colors focus:border-primary"
                                    />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="h-9 shrink-0"
                                        onClick={copyLink}
                                    >
                                        {copied ? (
                                            <Check className="size-3.5" aria-hidden />
                                        ) : (
                                            <Link2 className="size-3.5" aria-hidden />
                                        )}
                                        {copied ? "已复制" : "复制"}
                                    </Button>
                                </div>
                            </div>

                            <div>
                                <div className="mb-1.5 text-xs font-medium text-muted-foreground">分享到</div>
                                <div className="flex flex-wrap gap-2">
                                    {targets.map((target) => (
                                        <button
                                            key={target.key}
                                            type="button"
                                            onClick={() =>
                                                window.open(
                                                    target.href,
                                                    "_blank",
                                                    "noopener,noreferrer,width=640,height=480"
                                                )
                                            }
                                            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium transition-colors hover:bg-muted"
                                        >
                                            {target.label}
                                        </button>
                                    ))}
                                    {canNativeShare && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="h-9"
                                            onClick={handleNativeShare}
                                        >
                                            <Share2 className="size-3.5" aria-hidden />
                                            系统分享
                                        </Button>
                                    )}
                                </div>
                            </div>

                            <div>
                                <div className="mb-1.5 text-xs font-medium text-muted-foreground">分享海报</div>
                                <Button
                                    type="button"
                                    size="sm"
                                    className="h-9"
                                    disabled={generating || !poster}
                                    onClick={handleDownload}
                                >
                                    {generating ? (
                                        <Loader2 className="size-3.5 animate-spin" aria-hidden />
                                    ) : (
                                        <Download className="size-3.5" aria-hidden />
                                    )}
                                    {generating ? "正在生成…" : "保存海报"}
                                </Button>
                            </div>

                            <div className="mt-auto flex justify-end pt-1">
                                <Button type="button" variant="outline" size="sm" onClick={() => handleOpenChange(false)}>
                                    关闭
                                </Button>
                            </div>
                        </div>
                    </div>
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}
