import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowUpDown } from "lucide-react";

import { MomentCard } from "@/components/(blog)/moment-card";
import { MomentsRefreshButton } from "@/components/(blog)/moments-refresh-button";
import { NumberedPagination } from "@/components/(blog)/numbered-pagination";
import { PageBanner } from "@/components/(blog)/page-banner";
import { PostComments } from "@/components/(blog)/post-comments";
import { PageWithSidebar } from "@/components/(blog)/page-with-sidebar";

import { ApiError, getCommentsPageApi, getPublicMomentsApi } from "@/lib/api";
import { getCommentAuthor } from "@/lib/comment-author";
import { generateBlogMetadata } from "@/lib/seo";
import { getSiteConfigs } from "@/lib/site-config";
import { EmptyState } from "@/components/(blog)/empty-state";
import { isProEdition } from "@/lib/edition";
import { MessagesSquare } from "lucide-react";

export async function generateMetadata(): Promise<Metadata> {
    return generateBlogMetadata("朋友圈");
}

interface FcircleSearchParams {
    page?: string;
    sort_type?: string;
}

export default async function Fcircle({ searchParams }: { searchParams: Promise<FcircleSearchParams> }) {
    // PRO 专属页面：社区版后端没有对应接口（/public/essays 等），直接按 404 处理
    if (!(await isProEdition())) notFound();

    const sp = await searchParams;
    const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
    // 排序：published_at（发布时间，默认）/ created_at（抓取时间）
    const sortType = sp.sort_type === "created_at" ? "created_at" : "published_at";

    // 站点配置（服务端取数；横幅文案/背景图与每页条数全部由 moments.* 驱动）
    const config = await getSiteConfigs();
    const moments = config?.moments;
    // 每页条数取 moments.display_limit；配置缺失或非法（0/负数）时回落到 20
    const pageSize = moments?.display_limit && moments.display_limit > 0 ? moments.display_limit : 20;

    // 横幅：moments.enable 为真才渲染；字段缺失时回落到原页面文案
    const banner = moments?.enable ? (
        <PageBanner
            background={moments.top_background}
            tip={moments.tips}
            title={moments.title || "朋友圈"}
            description={moments.subtitle}
            action={{ text: moments.button_text, link: moments.button_link }}
        />
    ) : null;

    // 登录态：httpOnly cookie 有 token 即视为已登录
    const cookieStore = await cookies();
    const isLoggedIn = !!cookieStore.get("token")?.value;

    let data;
    let errorMessage: string | null = null;
    try {
        data = await getPublicMomentsApi({ page, page_size: pageSize, sort_type: sortType });
    } catch (err) {
        errorMessage = err instanceof ApiError ? err.message : "网络请求失败";
        data = null;
    }

    // 空态 / 错误态
    if (!data || data.list.length === 0) {
        return (
            <PageWithSidebar>
                <div className="w-full space-y-6">
                    {banner ?? <h1 className="editorial-serif text-3xl font-bold tracking-tight">朋友圈</h1>}
                    <EmptyState
                        icon={MessagesSquare}
                        title={errorMessage ? "暂时无法获取内容" : "暂无内容，敬请期待"}
                        description={errorMessage ?? undefined}
                    />
                </div>
            </PageWithSidebar>
        );
    }

    const totalPages = Math.max(1, Math.ceil(data.total / pageSize));
    const stats = data.statistics;
    // 评论区：target_path 用本页路由路径（后端字面匹配）
    const targetPath = "/fcircle";
    const commentPage = await getCommentsPageApi(targetPath);
    // 分页链接保留排序参数
    const pageHref = (p: number) =>
        `/fcircle?${sortType !== "published_at" ? `sort_type=${sortType}&` : ""}page=${p}`;

    return (
        <PageWithSidebar>
            <div className="w-full space-y-6">
                <header>
                    {banner ?? <h1 className="editorial-serif text-3xl font-bold tracking-tight">朋友圈</h1>}
                    {/* 统计 + 排序按钮（移动端纵向堆叠，桌面端同行；有横幅时与横幅留出间距） */}
                    <div
                        className={`${banner ? "mt-4" : "mt-1"} flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center`}
                    >
                        <p className="text-sm text-muted-foreground">
                            {stats
                                ? `${stats.active_links} 个活跃友链 · ${stats.total_moments} 篇动态`
                                : `共 ${data.total} 篇动态`}
                        </p>
                        {/* 排序切换：**柔和实底 chip**（圆角、浅灰底、无描边、字色用前景色保证可见）。
                            前两版都不行：描边胶囊"太 shadcn"，纯文字又"太不明显、很难看到"（用户反馈）——
                            所以取中间：有底色所以看得见，但不带边框/不用 shadcn 那套按钮形状。 */}
                        <Link
                            href={sortType === "published_at" ? "/fcircle?sort_type=created_at" : "/fcircle?sort_type=published_at"}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground/85 transition-colors hover:bg-primary/12 hover:text-primary"
                            title={sortType === "published_at" ? "当前按发布时间排序，点击改为按抓取时间" : "当前按抓取时间排序，点击改为按发布时间"}
                        >
                            <ArrowUpDown className="size-3.5" />
                            <span>{sortType === "published_at" ? "按发布时间" : "按抓取时间"}</span>
                        </Link>
                    </div>
                </header>

                {/* 网格：严格从左到右、逐行排列（最新在前）。grid-cols-1 保证移动端单列不按内容撑宽；
                    卡片右下角「评论」会把该条动态作为引用送到下方评论区（沿用同一个 target_path） */}
                {/* data-stagger：与友链页同一套入场动画（surface-rise，子元素每 100ms 依次上浮淡入）。
                    悬停的抬起/阴影在卡片内层，见 moment-card.tsx 的说明。 */}
                <div data-stagger className="fcircle-grid grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {data.list.map((moment) => (
                        <MomentCard key={moment.id} moment={moment} commentTargetPath={targetPath} />
                    ))}
                </div>

                <NumberedPagination page={page} totalPages={totalPages} makePageHref={pageHref} />

                {/* 上次抓取时间 + 刷新按钮（右下角） */}
                {stats?.last_updated_time && (
                    <p className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
                        上次抓取更新：{stats.last_updated_time}
                        <MomentsRefreshButton isLoggedIn={isLoggedIn} />
                    </p>
                )}

                {/* 评论区 */}
                <PostComments
                    targetPath={targetPath}
                    comments={commentPage.list}
                    total={commentPage.total}
                    author={await getCommentAuthor()}
                />
            </div>
        </PageWithSidebar>
    );
}
