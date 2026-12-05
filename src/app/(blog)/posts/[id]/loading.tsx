import { PostBodySkeleton, SkeletonBar, TocSkeleton } from "@/components/(blog)/loading-skeleton";

/**
 * 文章详情页骨架屏。
 *
 * 版面照 `posts/[id]/page.tsx` 的真实结构排：
 *   720px 正文（封面 → 标题 → 元信息 → 摘要 → 正文） + 桌面端 208px 目录窄栏。
 *
 * 外层 flex / gap / 宽度与 `PageWithSidebar` 带 toc 的分支保持一致（720 + 32 + 208 = 960），
 * 所以真正内容填进来时左右栏不会横向挪动。封面按「大多数文章有封面」处理，画成 min-h-60 的
 * 大图位；没有封面的文章填进来会矮一截，比反过来（画成窄标题、真图一进来把页面顶下去）稳。
 */
export default function PostLoading() {
    return (
        <div
            className="mx-auto flex w-full flex-1 flex-col lg:flex-row lg:gap-8"
            data-loading-skeleton
            aria-busy="true"
        >
            <span className="sr-only">文章加载中…</span>

            <div className="min-w-0 flex-1">
                <article className="mx-auto w-full min-w-0 max-w-[720px]" aria-hidden="true">
                    {/* 封面大图位 */}
                    <SkeletonBar className="min-h-60 w-full rounded-none md:min-h-76" />

                    {/* 标题 + 元信息（无封面版头的排法，间距同 page.tsx） */}
                    <div className="mt-6 space-y-3 border-b pb-6">
                        <SkeletonBar className="h-7 w-4/5 md:h-8" />
                        <SkeletonBar className="h-3.5 w-64 max-w-full" />
                    </div>

                    <PostBodySkeleton />
                </article>
            </div>

            {/* 目录窄栏：移动端不占位（真实页面走右下角悬浮目录抽屉） */}
            <aside className="hidden w-[208px] shrink-0 lg:block" aria-hidden="true">
                <div className="sticky top-24">
                    <TocSkeleton />
                </div>
            </aside>
        </div>
    );
}
