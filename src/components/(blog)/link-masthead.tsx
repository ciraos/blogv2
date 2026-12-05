import { LinkRandomVisit } from "@/components/(blog)/link-random-visit";
import type { LinkCategoryGroup } from "@/types/links";

/**
 * 友链页刊头（masthead）。
 *
 * 原来这个页面一上来就是鱼塘和卡片，没有任何"开场"：标题只出现在导航胶囊里，
 * 一百多张卡也没有目录，滚到哪算哪。这里补三件事，编辑部的报头语言与首页一致：
 *   1. 眉线（左：一句话定位；右：共 N 位 / M 个分组）
 *   2. 大号标题 + 导语 + 右侧「随机拜访」
 *   3. 报头双线下面挂一条目录，点分类名跳到对应分区（分区标题在 link-sections 里编号）
 *
 * 纯展示组件：数据由页面算好传进来，自己不取数。
 */
export function LinkMasthead({ sections, total }: { sections: LinkCategoryGroup[]; total: number }) {
    // 随机拜访要能跳全部友链：把分区拍平，顺手把没写协议的 url 补成 https
    const randomLinks = sections.flatMap(({ links }) =>
        links.map((link) => ({
            id: link.id,
            name: link.name,
            url: link.url.startsWith("http") ? link.url : `https://${link.url}`,
        }))
    );

    return (
        <section className="mb-10">
            {/* 眉线：左定位、右统计，等宽小字对齐 */}
            <div className="flex items-baseline justify-between gap-4 border-b border-border/70 pb-2 font-mono text-[11px] tabular-nums text-muted-foreground">
                <span>网上邻居</span>
                <span>
                    共 {total} 位 · {sections.length} 个分组
                </span>
            </div>

            <div className="mt-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
                <div className="min-w-0">
                    <h1 className="editorial-serif text-5xl leading-[1.04] font-bold tracking-tight sm:text-6xl">友情链接</h1>
                    <p className="editorial-serif mt-4 max-w-lg text-[15px] leading-relaxed text-muted-foreground">
                        网上邻居的名录。从这里去别人的院子里坐坐，看看他们最近在写什么。
                    </p>
                </div>

                <LinkRandomVisit links={randomLinks} />
            </div>

            {/* 报头双线：2px 粗线压一条发丝线（与首页刊头同一手法） */}
            <div className="mt-8 border-t-2 border-foreground/85" />
            <div className="mt-1 border-t border-border/70" />

            {/* 目录：编号 + 分类名 + 条数，点击平滑滚到分区 */}
            {sections.length > 0 && (
                <nav aria-label="友链分组目录" className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11px]">
                    <span className="text-muted-foreground/70">目录</span>
                    {sections.map(({ category, links }, index) => (
                        <a
                            key={category.id}
                            href={`#link-cat-${category.id}`}
                            className="group inline-flex items-baseline gap-1.5 transition-colors"
                        >
                            <span className="tabular-nums text-muted-foreground/60 group-hover:text-primary/70">
                                {String(index + 1).padStart(2, "0")}
                            </span>
                            <span className="text-foreground/85 group-hover:text-primary">{category.name}</span>
                            <span className="tabular-nums text-muted-foreground/70">{links.length}</span>
                        </a>
                    ))}
                </nav>
            )}
        </section>
    );
}
