/**
 * 首屏加载动画（`#initial-loader`）。
 *
 * 目标只有一个：**JS 跑到之前别让用户看白屏**。所以它是纯 SSR 输出的 HTML + SVG，
 * 样式在 `globals.css` 的「首屏加载动画」段 —— 不依赖任何客户端代码，样式表一到位就能转。
 * hydration 完成后由同目录的 `InitialLoaderHide` 给 `<html>` 打上 `data-loaded="true"` 淡出。
 *
 * 只出现一次：本项目没有统一根布局，`(blog)` / `(auth)` / `admin` / `music` 四组各自渲染
 * `<html>/<body>`，所以四个 layout 各挂一份（和 TopProgress 同一套办法）；组内软导航时
 * layout 不重挂，动画也不会再跳出来。
 *
 * `pointer-events: none`（CSS 里）：万一哪天 JS 挂了、动画没被撤掉，也不会把整站点击挡死；
 * 顺带用 `<noscript>` 兜一层，禁用 JS 时直接不显示。
 */
export function InitialLoader() {
    return (
        <>
            <div id="initial-loader" role="status" aria-live="polite">
                <svg className="initial-loader-ring" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
                    {/* 底圈：主题色 16% 透明度，给转动的弧一个「轨道」 */}
                    <circle className="initial-loader-track" cx="24" cy="24" r="20" fill="none" strokeWidth="2" />
                    {/* 弧：留一段缺口转动，比整圈更像「在读盘」 */}
                    <circle className="initial-loader-arc" cx="24" cy="24" r="20" fill="none" strokeWidth="2" strokeLinecap="round" />
                </svg>
                <span className="sr-only">加载中…</span>
            </div>
            {/* 没有 JS 就永远等不到 data-loaded，直接藏掉，别把人挡在门外。
                必须用 dangerouslySetInnerHTML：<noscript> 里有子元素时，开了 JS 的浏览器会把它
                当纯文本解析，React 水合时对不上（元素 vs 文本）→ 报警。 */}
            <noscript
                dangerouslySetInnerHTML={{
                    __html: "<style>#initial-loader{display:none!important}</style>",
                }}
            />
        </>
    );
}
