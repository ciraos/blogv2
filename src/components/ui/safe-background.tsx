export interface SafeBackgroundProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
    /** 背景图地址（为空时只渲染一个透明块，不画任何图） */
    src?: string | null;
    /** 定位提示，仅写到 `data-img-context` 供 DevTools 查看 */
    context?: string;
}

/**
 * `background-image` 的封装。
 *
 * **不做失败兜底**（用户要求）：背景图挂了就是那块区域没图，不换占位图也不加底色 ——
 * CSS 背景没有 onError，要探测只能 `new Image()` 预加载，而兜底本身会把配置错误掩盖掉。
 *
 * 只用于「静态写死」的 CSS 背景（微信卡片正/背面、关于页统计卡封面等）；
 * 用 `<img>` 渲染的图请走 `SafeImage` / `CoverImage`。
 */
export function SafeBackground({ src, context, className, style, ...rest }: SafeBackgroundProps) {
    const url = src?.trim() ?? "";

    return (
        <div
            {...rest}
            data-img-context={context || undefined}
            className={className}
            style={
                url
                    ? { backgroundImage: `url("${url}")`, backgroundSize: "cover", backgroundPosition: "center", ...style }
                    : style
            }
        />
    );
}
