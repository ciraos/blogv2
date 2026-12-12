import type { ReactNode } from "react";

/**
 * 全站统一的「报头」（masthead）—— 抄的是友链页那一版。
 *
 * 结构从上到下：
 *   1. 眉线：左边一句定位（栏目名）、右边统计，等宽小字，下面压一条发丝线
 *   2. 大号衬线标题 + 导语（衬线、灰），右侧可放一个操作按钮
 *   3. 报头双线：2px 粗线压一条发丝线（首页 / 友链页同一手法）
 *   4. 可选目录：编号 + 名称 + 条数，点击平滑滚动（锚点）
 *
 * 纯展示组件：不取数、不带状态，服务端组件直接用。
 */
export function PageMasthead({
    eyebrow,
    title,
    description,
    meta,
    actions,
    toc,
}: {
    /** 眉线左侧：栏目定位，如「全部文章」「互动」 */
    eyebrow?: string;
    title: string;
    description?: string;
    /** 眉线右侧：统计信息，如「共 128 篇 · 4 个分类」 */
    meta?: ReactNode;
    /** 标题右侧的操作（按钮/链接） */
    actions?: ReactNode;
    /** 目录项：锚点 + 名称 + 右侧计数 */
    toc?: { href: string; label: string; count?: number | string }[];
}) {
    return (
        <section className="mb-8">
            {(eyebrow || meta) && (
                <div className="flex items-baseline justify-between gap-4 border-b border-border/70 pb-2 font-mono text-[11px] tabular-nums text-muted-foreground">
                    <span>{eyebrow}</span>
                    <span>{meta}</span>
                </div>
            )}

            <div className="mt-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
                <div className="min-w-0">
                    <h1 className="editorial-serif text-4xl leading-[1.06] font-bold tracking-tight sm:text-5xl">{title}</h1>
                    {description && (
                        <p className="editorial-serif mt-3 max-w-lg text-[15px] leading-relaxed text-muted-foreground">
                            {description}
                        </p>
                    )}
                </div>
                {actions && <div className="shrink-0">{actions}</div>}
            </div>

            {/* 报头双线：2px 粗线压一条发丝线 */}
            <div className="mt-7 border-t-2 border-foreground/85" />
            <div className="mt-1 border-t border-border/70" />

            {toc && toc.length > 0 && (
                <nav aria-label="页内目录" className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11px]">
                    <span className="text-muted-foreground/70">目录</span>
                    {toc.map((item, index) => (
                        <a key={item.href} href={item.href} className="group inline-flex items-baseline gap-1.5 transition-colors">
                            <span className="tabular-nums text-muted-foreground/60 group-hover:text-primary/70">
                                {String(index + 1).padStart(2, "0")}
                            </span>
                            <span className="text-foreground/85 group-hover:text-primary">{item.label}</span>
                            {item.count !== undefined && (
                                <span className="tabular-nums text-muted-foreground/70">{item.count}</span>
                            )}
                        </a>
                    ))}
                </nav>
            )}
        </section>
    );
}
