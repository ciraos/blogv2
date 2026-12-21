"use client";
import { useState } from "react";
import Link from "next/link";
import {
    Bell,
    Coins,
    Share2
} from "lucide-react";

import { RewardDialog, type RewardQrItem } from "@/components/(blog)/reward-dialog";
import { ShareDialog } from "@/components/(blog)/share-dialog";
import { SubscribeDialog } from "@/components/(blog)/subscribe-dialog";
import { SafeImage } from "@/components/ui/safe-image";

export interface PostRewardView {
    /** post.reward.enable：总开关 */
    enabled: boolean;
    /** post.reward.button_text */
    buttonText: string;
    /** post.reward.title（弹窗标题） */
    title: string;
    wechatLabel: string;
    alipayLabel: string;
    wechatEnable: boolean;
    alipayEnable: boolean;
    /** 已解析成完整地址的收款码 */
    wechatQr: string | null;
    alipayQr: string | null;
    /** post.reward.list_button_text / list_button_desc */
    listButtonText: string;
    listButtonDesc: string;
}

export interface PostActionsConfig {
    /** 站点名称 */
    siteName: string;
    /** 作者 */
    author: string;
    /** 站点口号（副标题） */
    subtitle: string;
    /** 站点首页链接 */
    siteUrl: string;
    /** 站长头像（已解析为完整 URL，来自 site-config USER_AVATAR） */
    userAvatar?: string | null;
    /** 备案号 */
    icp: string;
    /** 是否显示 打赏/订阅/分享 按钮（来自 post.copyright） */
    showRewardButton: boolean;
    showSubscribeButton: boolean;
    showShareButton: boolean;
    /**
     * 版权声明 HTML：由服务端按 post.copyright.*_template 渲染好（占位符已替换）。
     * 模板本身允许写 <a>，所以这里用 dangerouslySetInnerHTML 渲染。
     */
    copyrightHtml: string;
    /**
     * 订阅功能（post.subscribe.*）：enable=false 时整颗按钮不渲染 ——
     * 后台没开启却留一个点了没反应的按钮，比没有更糟。
     */
    subscribe?: {
        enabled: boolean;
        buttonText: string;
        dialogTitle: string;
        dialogDesc: string;
    };
    /** 打赏弹层（post.reward.*） */
    reward?: PostRewardView | null;
}

interface PostActionsProps extends PostActionsConfig {
    /** 文章标题（分享用） */
    title?: string;
    /** 当前文章链接（分享用，可相对 / 绝对） */
    url?: string;
    /** 文章摘要（分享文案 / 海报简介） */
    description?: string;
    /** 文章封面（分享海报用） */
    coverImage?: string | null;
    /** 发布时间（分享海报用，已格式化） */
    publishDate?: string;
}

/**
 * 文章末尾操作块：版权信息 + 打赏 / 订阅 / 分享（对齐线上 PostCopyright）。
 * 数据由服务端组件（文章页）从 /public/site-config 获取后通过 props 传入，
 * 客户端组件内不做网络请求（避免浏览器直连后端 CORS 问题）。
 */
export function PostActions({
    siteName,
    author,
    subtitle,
    siteUrl,
    userAvatar,
    showRewardButton,
    showSubscribeButton,
    showShareButton,
    copyrightHtml,
    subscribe,
    reward,
    title,
    url,
    description,
    coverImage,
    publishDate,
}: PostActionsProps) {
    const [subscribeOpen, setSubscribeOpen] = useState(false);
    const [rewardOpen, setRewardOpen] = useState(false);
    const [shareOpen, setShareOpen] = useState(false);
    // 订阅开关没开时整颗按钮都不渲染（含只有 show_subscribe_button 打开的情况）
    const subscribeEnabled = showSubscribeButton && subscribe?.enabled === true;

    // 打赏：总开关 + 至少配置了一张可用收款码才出按钮（对齐官方前端）
    const rewardQrs: RewardQrItem[] = [];
    if (reward?.enabled) {
        if (reward.wechatEnable && reward.wechatQr) {
            rewardQrs.push({ key: "wechat", label: reward.wechatLabel?.trim() || "微信", src: reward.wechatQr });
        }
        if (reward.alipayEnable && reward.alipayQr) {
            rewardQrs.push({ key: "alipay", label: reward.alipayLabel?.trim() || "支付宝", src: reward.alipayQr });
        }
    }
    const rewardEnabled = showRewardButton && rewardQrs.length > 0;

    // 订阅 —— 打开订阅弹窗（邮箱 + 验证码，接口见 lib/api-subscribe.ts）
    function handleSubscribe() {
        setSubscribeOpen(true);
    }

    // 分享 —— 打开分享弹窗（链接复制 / 社交平台 / 分享海报）
    function handleShare() {
        setShareOpen(true);
    }

    const showButtons = rewardEnabled || subscribeEnabled || showShareButton;

    return (
        <div className="mt-16 w-full border-y border-border/60 bg-linear-to-r from-transparent via-primary/[0.04] to-transparent py-5">
            <div className="flex flex-col items-center gap-2">
                {userAvatar && (
                    <Link href={siteUrl} target="_blank" className="block relative z-10 -mt-12">
                        <SafeImage
                            src={userAvatar}
                            alt="站长头像"
                            context="站长头像（文章底部）"
                            className="size-16 rounded-full border-2 border-white object-cover shadow-sm dark:border-border"
                        />
                    </Link>
                )}
                <div className="m-0 text-center">
                    <div>{siteName}</div>
                    <div className="text-xs text-muted-foreground">{subtitle}</div>
                </div>
            </div>

            {showButtons && (
                <div className="my-2.5 flex items-center justify-center gap-5">
                    {rewardEnabled && (
                        <button
                            type="button"
                            onClick={() => setRewardOpen(true)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-red-500 px-5 text-sm font-medium text-white transition-opacity hover:opacity-90"
                            aria-label="打赏作者"
                        >
                            <Coins className="size-4" />
                            {reward?.buttonText?.trim() || "打赏作者"}
                        </button>
                    )}
                    {subscribeEnabled && (
                        <button
                            type="button"
                            onClick={handleSubscribe}
                            className="inline-flex h-9 items-center gap-1.5 rounded-md border bg-green-500 px-5 text-sm font-medium text-white transition-colors hover:opacity-90"
                            aria-label="订阅"
                        >
                            <Bell className="size-4" />
                            {subscribe?.buttonText?.trim() || "订阅"}
                        </button>
                    )}
                    {showShareButton && (
                        <button
                            type="button"
                            onClick={handleShare}
                            className="inline-flex h-9 items-center gap-1.5 rounded-md border bg-blue-500 px-5 text-sm font-medium text-white transition-colors hover:opacity-90"
                            aria-label="分享"
                        >
                            <Share2 className="size-4" />
                            分享
                        </button>
                    )}
                </div>
            )}

            {/*
              版权声明：文案/结构全部来自 post.copyright.*_template（服务端渲染好占位符）。
              [&_a] 让后台模板里的链接继承原来的下划线点线样式，深浅色随 muted-foreground 走。
            */}
            <div
                className="text-center text-xs text-muted-foreground [&_a]:underline [&_a]:decoration-dotted"
                dangerouslySetInnerHTML={{ __html: copyrightHtml }}
            />

            {/* 订阅弹窗：只有开关打开才可能触发，但组件本身常驻（避免 open 时再加节点） */}
            <SubscribeDialog
                open={subscribeOpen}
                onOpenChange={setSubscribeOpen}
                title={subscribe?.dialogTitle}
                description={subscribe?.dialogDesc}
                submitText={subscribe?.buttonText}
            />

            {/* 打赏弹层：展示微信 / 支付宝收款码 */}
            <RewardDialog
                open={rewardOpen}
                onOpenChange={setRewardOpen}
                title={reward?.title}
                items={rewardQrs}
                listLink={
                    reward?.listButtonText?.trim()
                        ? {
                              href: "/about#reward",
                              text: reward.listButtonText,
                              desc: reward.listButtonDesc,
                          }
                        : null
                }
            />

            {/* 分享弹窗：复制链接 / 社交平台 / 海报 */}
            <ShareDialog
                open={shareOpen}
                onOpenChange={setShareOpen}
                title={title?.trim() || siteName}
                url={url || "/"}
                description={description}
                author={author}
                authorAvatar={userAvatar}
                siteName={siteName}
                siteSubtitle={subtitle}
                coverImage={coverImage}
                publishDate={publishDate}
            />
        </div>
    );
}
