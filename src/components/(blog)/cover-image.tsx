import Image from "next/image";

/**
 * 文章封面的默认图（`public/default-cover-v2.png`）。
 *
 * 只在「文章没配封面」时使用 —— 配了封面但加载失败就让它显示破图（不做失败兜底）。
 * 文件名带 `-v2` 是为了绕开 next/image / 浏览器 / CDN 按 URL 的缓存
 * （不能加 `?v=2`：本项目 localPatterns 只允许空 search，next/image 会报错）。
 */
export const DEFAULT_COVER_IMAGE = "/default-cover-v2.png";

export interface CoverImageProps extends Omit<React.ComponentProps<typeof Image>, "src"> {
    /** 封面地址（resolvePostCover 的结果；为空时用 DEFAULT_COVER_IMAGE） */
    src?: string | null;
    /** 定位提示，仅写到 `data-img-context` 供 DevTools 查看 */
    context?: string;
}

/**
 * 文章封面的 `<Image>` 封装。
 *
 * 封面走 `next/image`（经过 /_next/image 优化），与 `SafeImage` 的原生 `<img>`
 * 不能混用，所以单独一个组件：只补「没封面 → 默认封面」，**失败不做兜底**。
 */
export function CoverImage({ src, context, alt = "", ...rest }: CoverImageProps) {
    const value = src?.trim() || DEFAULT_COVER_IMAGE;

    return <Image {...rest} src={value} alt={alt} data-img-context={context || undefined} />;
}
