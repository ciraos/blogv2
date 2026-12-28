import type { Metadata } from 'next';
import Link from 'next/link';
import "./globals.css";

import { BackButton } from "@/components/back-button";
import { getSiteConfigs } from "@/lib/site-config";
import { resolveAssetUrl } from "@/lib/utils";
import { SiteConfigResponse } from "@/types/site-config";
import { API_URL } from "@/lib/api";

const site_url = process.env.NEXT_PUBLIC_SITE_URL;


export async function generateMetadata(): Promise<Metadata> {
    try {
        const a = await fetch(`${API_URL}/public/site-config`);
        const data: SiteConfigResponse = await a.json();
        // apple-touch-icon：动态引用后端 logo（PNG 优先），无本地静态文件
        const appleIcon = site_url + (data.data.LOGO_URL_192x192 || data.data.LOGO_URL || data.data.ICON_URL);
        return {
            icons: {
                icon: site_url + data.data.ICON_URL,
                apple: appleIcon,
            },
            title: data.data.APP_NAME + " | 页面未找到"
        };
    } catch {
        return { title: "页面未找到" };
    }
}

export default async function NotFound() {
    // 404 配图：取 site-config 的 post.page404.default_image（后台「文章 → 404 页面」里可换），
    // 当作页面背后的装饰图层（压暗后铺底），不挡 404 大字、幽灵和按钮。
    // 取不到配置就整层不渲染 —— 404 页不能因为后端挂了而报错。
    const config = await getSiteConfigs().catch(() => undefined);
    const page404Image = resolveAssetUrl(config?.post?.page404?.default_image);

    return (
        <div className="relative flex min-h-[calc(100dvh-10rem)] w-full flex-col items-center justify-center gap-7 overflow-hidden py-16 text-center">
            {/* 背景装饰：漂浮圆点 + 模糊光斑 */}
            <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                <span className="nf-dot left-[10%] top-[18%] size-2.5 bg-primary/40" />
                <span className="nf-dot left-[85%] top-[24%] size-2 bg-primary/30" style={{ animationDelay: "-1.2s" }} />
                <span className="nf-dot left-[16%] top-[72%] size-2 bg-primary/30" style={{ animationDelay: "-2.5s" }} />
                <span className="nf-dot left-[82%] top-[70%] size-3 bg-primary/25" style={{ animationDelay: "-3.8s" }} />
                <span className="nf-dot left-[52%] top-[10%] size-1.5 bg-primary/30" style={{ animationDelay: "-0.6s" }} />
                <span className="absolute -left-24 top-20 size-72 rounded-full bg-primary/10 blur-3xl" />
                <span className="absolute -right-24 bottom-16 size-64 rounded-full bg-primary/5 blur-3xl" />
            </div>

            {/* 404 渐变大字 */}
            <div className="relative select-none bg-gradient-to-b from-foreground via-foreground to-muted-foreground bg-clip-text text-[6.5rem] font-black leading-none tracking-tight text-transparent md:text-[9rem]">
                404
            </div>

            {/* 404 配图（site-config 的 post.page404.default_image，后台可换）：
                配了图就显示图、不再画 CSS 幽灵（两者叠在一起会很乱）；没配图回落到幽灵。
                深色模式下反色 + screen 混合，让白底图的线条在深色背景上也能看清。 */}
            {page404Image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src={page404Image}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="relative h-[200px] w-auto max-w-[70%] select-none object-contain mix-blend-multiply md:h-[240px] dark:invert dark:mix-blend-screen"
                />
            ) : (
                <div className="nf-ghost relative" aria-hidden="true">
                    <span className="absolute left-[26px] top-[46px] size-3.5 rounded-full bg-foreground" />
                    <span className="absolute right-[26px] top-[46px] size-3.5 rounded-full bg-foreground" />
                    <span className="absolute left-[33px] top-[61px] size-2.5 rounded-full bg-pink-300/80" />
                    <span className="absolute right-[33px] top-[61px] size-2.5 rounded-full bg-pink-300/80" />
                    <span className="absolute left-1/2 top-[80px] h-2 w-7 -translate-x-1/2 rounded-b-full border-b-2 border-foreground" />
                </div>
            )}

            {/* 文案 */}
            <div className="relative space-y-2">
                <h2 className="text-2xl font-bold tracking-tight">页面走丢了</h2>
                <p className="text-sm text-muted-foreground">
                    你访问的页面不存在或已被移除，去看看别的内容吧。
                </p>
            </div>

            {/* 按钮 */}
            <div className="relative mt-1 flex flex-wrap justify-center gap-3">
                <Link
                    href="/"
                    className="inline-flex items-center rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/80"
                >
                    返回首页
                </Link>
                {/* 与「返回首页」同款主按钮，只是目标换到后台工作台（/admin 会再跳 /admin/dashboard）。
                    未登录时后台 layout 的鉴权门会把他引到登录页，符合预期。 */}
                <Link
                    href="/admin/dashboard"
                    className="inline-flex items-center rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/80"
                >
                    返回仪表盘
                </Link>
                <Link
                    href="/archives"
                    className="inline-flex items-center rounded-lg border px-5 py-2.5 text-sm font-medium transition-colors hover:bg-muted"
                >
                    查看文章
                </Link>
                <BackButton />
            </div>
        </div>
    );
}
