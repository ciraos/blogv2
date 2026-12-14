/**
 * 页面容器。
 *
 * 右侧边栏已经下线（`BlogSidebar` 及其状态链 CollapsibleAside / SidebarCollapseProvider
 * 一并删除，`SHOW_SIDEBAR` 开关也没有了）。这层容器保留两个价值：
 *   1. 所有页面统一走同一个入口，将来换布局只改这里；
 *   2. 文章页的目录窄栏（`toc`）——它原来长在侧栏里，侧栏下线后由页面单独传进来，
 *      lg 起占 208px，与 720px 正文正好凑满 .main 的 960px（720 + 32 间距 + 208）。
 */
const TOC_RAIL_WIDTH = "w-[208px]";

export function PageWithSidebar({
    children,
    toc,
}: {
    children: React.ReactNode;
    /** 文章页目录；不传 = 单栏（其它页面维持原样，纵向间距一点不动） */
    toc?: React.ReactNode;
}) {
    if (!toc) {
        // 无目录栏：宽度由外层 .main 决定（960px），这里只负责纵向排布
        return <div className="mx-auto flex w-full flex-1 flex-col">{children}</div>;
    }

    return (
        // lg 不加 items-start：目录边栏要拉伸到与正文同高，里面的 sticky 才有可移动的空间
        <div className="mx-auto flex w-full flex-1 flex-col lg:flex-row lg:gap-8">
            <div className="min-w-0 flex-1">{children}</div>
            {/* 目录只在桌面端占位（移动端入口是右下角悬浮按钮的目录抽屉，避免和正文抢地方） */}
            <aside className={`hidden shrink-0 lg:block ${TOC_RAIL_WIDTH}`}>
                <div className="sticky top-24">{toc}</div>
            </aside>
        </div>
    );
}
