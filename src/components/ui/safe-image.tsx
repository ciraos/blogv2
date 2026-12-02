/**
 * 原生 `<img>` 的薄封装。
 *
 * **不做任何加载失败兜底**（用户要求）：图挂了就让它显示浏览器的破图，不去换占位图、
 * 也不隐藏 —— 兜底图会把「后端 404 / 配置项填错」这类真问题盖住，看起来一切正常。
 *
 * 它现在只负责两件小事：
 *  - `src` 为空（后台可配项没填）时整块不渲染，不留空 `<img>`；
 *  - `context` 写到 `data-img-context`，DevTools 里能看出这块图来自哪个配置项。
 *
 * 为什么不接 `next/image`：这些图多来自后端同源代理（`/api/f`、`/api/pro/images`），
 * 主机名不在 `next.config.ts` 的 remotePatterns 里会被直接拒绝；封面走 `CoverImage`。
 */
export interface SafeImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src"> {
    /** 图片地址（允许 null / undefined，此时整个元素不渲染） */
    src?: string | null;
    /** 定位提示，仅写到 `data-img-context` 供 DevTools 查看 */
    context?: string;
}

export function SafeImage({ src, context, alt = "", ...rest }: SafeImageProps) {
    const value = src?.trim() ?? "";
    if (!value) return null;

    return (
        // eslint-disable-next-line @next/next/no-img-element
        <img {...rest} src={value} alt={alt} data-img-context={context || undefined} />
    );
}
