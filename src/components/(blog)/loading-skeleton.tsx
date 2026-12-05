/**
 * 路由级骨架屏的零件（只在 `loading.tsx` 里用，不参与正常渲染）。
 *
 * 形状照抄真实组件而不是随便糊几个灰条，切换回来时才不会「跳一下」：
 *  - `MastheadSkeleton`  ← HomeMasthead（眉线 + 大标题 + 导语 + 报头双线）
 *  - `LeadStorySkeleton` ← HomeLeadStory（左文案 / 右 360px 封面，sm 起并排）
 *  - `ArticleRowSkeleton`← ArticleCard（日期 | 标题摘要 | 112px 封面）
 *  - `PostBodySkeleton`  ← 文章正文（段落行，行距同正文）
 *  - `TocSkeleton`       ← PostToc（右侧 208px 窄栏的目录条目）
 *
 * 尺寸与间距都沿用真实组件的 class，改版时两边一起改；这里只是把「字」换成灰块。
 */

/**
 * 骨架块。
 *
 * 为什么不用 ui/skeleton 的 `bg-muted`：前台底色就是 `--background`（浅色 #f4f4f4），
 * `--muted` 是 oklch(0.97) ≈ #f5f5f5 —— 两个值几乎一样，骨架屏在浅色下等于隐形
 * （实测截图里就是一片白）。这里改用「前景色 10% 透明度」：浅色下是 #e0e0e0 级别的灰，
 * 深色下是比卡片略亮一档的灰，两种模式都能看出层次，也不用再单独定义一套色板。
 */
export function SkeletonBar({ className }: { className?: string }) {
    return <div aria-hidden="true" className={`animate-pulse rounded-md bg-foreground/10 ${className ?? ""}`} />;
}

/** 首页刊头：一段眉线 + 大号站名 + 一句导语，底部报头双线收口 */
export function MastheadSkeleton() {
    return (
        <section className="mb-10" aria-hidden="true">
            <div className="flex items-baseline justify-between gap-4 border-b border-border/70 pb-2">
                <SkeletonBar className="h-3 w-24" />
                <SkeletonBar className="h-3 w-12" />
            </div>

            <div className="mt-6 space-y-4">
                <SkeletonBar className="h-12 w-2/3 sm:h-14 sm:w-1/2" />
                <SkeletonBar className="h-4 w-56 max-w-full" />
            </div>

            <div className="mt-8 border-t-2 border-foreground/85" />
            <div className="mt-1 border-t border-border/70" />
        </section>
    );
}

/** 首页头条：左边标题/摘要/元信息，右边 3:2 封面（窄屏上下叠） */
export function LeadStorySkeleton() {
    return (
        <div className="flex flex-col gap-6 pb-10 sm:flex-row sm:items-start sm:gap-10" aria-hidden="true">
            <div className="min-w-0 flex-1 space-y-3">
                <SkeletonBar className="h-3 w-28" />
                <SkeletonBar className="h-7 w-4/5" />
                <SkeletonBar className="h-7 w-3/5" />
                <div className="space-y-2 pt-1">
                    <SkeletonBar className="h-3.5 w-full" />
                    <SkeletonBar className="h-3.5 w-11/12" />
                    <SkeletonBar className="h-3.5 w-4/5" />
                </div>
                <SkeletonBar className="mt-1 h-3 w-40" />
            </div>

            <SkeletonBar className="aspect-[3/2] w-full shrink-0 rounded-[6px] sm:w-[360px]" />
        </div>
    );
}

/** 目录里的一行文章：日期、标题、两行摘要、一行元信息、右侧 112px 封面 */
export function ArticleRowSkeleton() {
    return (
        <div
            className="grid grid-cols-[64px_minmax(0,1fr)] items-start gap-x-5 border-b border-border/60 py-6 last:border-b-0 sm:grid-cols-[80px_minmax(0,1fr)_112px]"
            aria-hidden="true"
        >
            <SkeletonBar className="mt-1 h-3 w-14" />

            <div className="min-w-0 space-y-2">
                <SkeletonBar className="h-4 w-4/5" />
                <SkeletonBar className="h-3.5 w-full" />
                <SkeletonBar className="h-3.5 w-2/3" />
                <SkeletonBar className="mt-1 h-3 w-32" />
            </div>

            <SkeletonBar className="mt-0.5 hidden aspect-[3/2] w-[112px] rounded-[6px] sm:block" />
        </div>
    );
}

/** 正文段落：行高与正文一致，段落之间留一个空行位 */
const POST_BODY_LINES = ["w-full", "w-11/12", "w-full", "w-4/5", "w-full", "w-10/12", "w-full", "w-3/4"] as const;

export function PostBodySkeleton() {
    return (
        <div className="mt-8 space-y-3 border-t border-border/60 pt-8" aria-hidden="true">
            {POST_BODY_LINES.map((width, index) => (
                <SkeletonBar key={`${width}-${index}`} className={`h-4 ${width}`} />
            ))}
            <div className="h-4" />
            <SkeletonBar className="h-4 w-full" />
            <SkeletonBar className="h-4 w-11/12" />
            <SkeletonBar className="h-4 w-2/3" />
        </div>
    );
}

/** 文章页右侧目录栏（桌面端）：标题 + 若干层级缩进的条目 */
const TOC_LINES = [
    { width: "w-full", indent: false },
    { width: "w-11/12", indent: true },
    { width: "w-4/5", indent: true },
    { width: "w-full", indent: false },
    { width: "w-10/12", indent: true },
    { width: "w-3/4", indent: true },
] as const;

export function TocSkeleton() {
    return (
        <div className="space-y-3" aria-hidden="true">
            <SkeletonBar className="mb-4 h-3.5 w-16" />
            {TOC_LINES.map((line, index) => (
                <SkeletonBar
                    key={`${line.width}-${index}`}
                    className={`h-3 ${line.width} ${line.indent ? "ml-3" : ""}`}
                />
            ))}
        </div>
    );
}
