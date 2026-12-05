import {
    ArticleRowSkeleton,
    LeadStorySkeleton,
    MastheadSkeleton,
} from "@/components/(blog)/loading-skeleton";

/**
 * `(blog)` 段的通用骨架屏。
 *
 * 为什么放组根：整组原来一个 `loading.tsx` 都没有，切页时只有顶部那条进度条，
 * 内容区是空的。这里按「刊头 + 头条 + 目录」排 —— 首页正好照抄，列表页（/posts、/essay、
 * /link…）也对得上同样的版面节奏，不会出现「先空一大块、再突然落下来」。
 *
 * 文章详情有更贴切的 `posts/[id]/loading.tsx`（就近匹配优先），不会走到这里。
 * 这个 fallback 只占住 `.main` 的内容槽，header / 页脚 / 大图都由 layout 保住，不会重绘。
 */
export default function BlogLoading() {
    return (
        <div className="w-full" data-loading-skeleton aria-busy="true">
            <span className="sr-only">页面加载中…</span>

            <MastheadSkeleton />
            <LeadStorySkeleton />

            <div className="border-t border-border/60">
                {Array.from({ length: 4 }, (_, index) => (
                    <ArticleRowSkeleton key={index} />
                ))}
            </div>
        </div>
    );
}
