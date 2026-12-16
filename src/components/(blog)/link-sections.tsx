import { LinkCard } from "@/components/(blog)/link-card";
import type { LinkCategoryGroup } from "@/types/links";
import { EmptyState } from "@/components/(blog)/empty-state";
import { Link2 } from "lucide-react";

/**
 * 友链分区列表（纯展示）：
 * 服务端已按分类 id 升序分组、分类内按后台 sort_order 降序排好，此处直接渲染。
 *
 * 分区标题用「报纸小标」：编号（与刊头目录的序号一致）+ 分类名 + 描述 + 右端条数，
 * 下面一条细线收住。每个分区自带 `id`，供刊头目录锚点跳转（`scroll-mt` 是给吸顶导航留的余量）。
 *
 * 注：分区里只有状态 APPROVED 的友链 —— INVALID（失联）在访客侧拿不到，
 * 见 lib/api.ts 里 getLinksGroupedByCategoryApi 的注释。
 */
export function LinkSections({ sections }: { sections: LinkCategoryGroup[] }) {
    if (sections.length === 0) {
        return <EmptyState icon={Link2} title="暂无友情链接" description="还没有通过审核的友链，欢迎申请。" />;
    }

    return (
        <>
            {sections.map(({ category, links }, index) => (
                <section key={category.id} id={`link-cat-${category.id}`} className="scroll-mt-24">
                    <div className="mb-3 flex items-baseline gap-3 border-b border-border/60 pb-2">
                        <span className="font-mono text-[11px] tabular-nums text-muted-foreground/70">
                            {String(index + 1).padStart(2, "0")}
                        </span>
                        <h2 className="editorial-serif text-xl leading-none font-semibold tracking-tight">
                            {category.name}
                        </h2>
                        {category.description && (
                            <span className="min-w-0 truncate text-xs text-muted-foreground">{category.description}</span>
                        )}
                        <span className="ml-auto shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
                            {links.length} 位
                        </span>
                    </div>

                    {/* 响应式列数：手机 2 列（卡片已按 175px 收窄）→ 平板 768 起 4 列 → 桌面仍 4 列 */}
                    <div data-stagger className="link-grid grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
                        {links.map((link) => (
                            <LinkCard key={link.id} link={link} />
                        ))}
                    </div>
                </section>
            ))}
        </>
    );
}
