import { cn } from "@/lib/utils";

interface IconProps {
    /** 图标名：AnZhiYu 字库类名（`anzhiyu-icon-book`）或 Iconify 写法（`fa6-brands:github`） */
    name?: string;
    className?: string;
}

/**
 * `fa6-brands:github` / `ri:github-fill` 这类 Iconify 名 → 本地字库的类名。
 *
 * 为什么要这张表：本项目没有 Iconify 运行时，图标只有一套 AnZhiYu 字库
 * （[iconfont.css](../app/iconfont.css)，iconfont.cn 项目 2508400 的 123 个字形）。
 * 而后端配置里存的是**官方主题的 Iconify 名**（页脚社交栏就是 8 个 `fa6-*`），
 * 以前 `Icon` 只认 `anzhiyu-icon-` 前缀，其余一律返回 null —— 页脚那排社交图标于是
 * 一个都不渲染（深色下尤其像"图标丢了"，浅色下只是空着）。
 *
 * 映射规则：取冒号后面的名字，先查别名表，再按 `anzhiyu-icon-<名字>` 试一次。
 * 字库里没有的会渲染成宽度为 0 的空 `<i>`（与以前"不显示"等价，不会出现乱码方块），
 * 所以这张表可以慢慢补，不需要一次性对齐官方全部图标。
 */
const GLYPH_ALIASES: Record<string, string> = {
    // fa6 语义名 → 字库里的实际名字（字库把 facebook 记作 facebook1）
    facebook: "facebook1",
    "facebook-f": "facebook1",
    twitter: "weibo",
    "twitter-fill": "weibo",
    // iconfont.css 末尾注释列出的「Iconify 名误加了 anzhiyu- 前缀」那批，按官方建议退到同类字形
    "github-fill": "github",
    "bilibili-fill": "bilibili",
    "qq-fill": "qq",
};

/** 把配置里的图标名解析成字库类名；解析不出来返回 null（不渲染） */
function resolveIconClass(name?: string): string | null {
    const value = name?.trim();
    if (!value) return null;

    // 已经是字库类名：原样使用
    if (value.startsWith("anzhiyu-icon-")) return value;

    // Iconify 写法：`prefix:glyph`
    const iconify = /^[a-z0-9-]+:([a-z0-9-]+)$/i.exec(value);
    if (!iconify) return null;

    const glyph = GLYPH_ALIASES[iconify[1].toLowerCase()] ?? iconify[1].toLowerCase();
    return `anzhiyu-icon-${glyph}`;
}

/**
 * 站点图标（AnZhiYu 字库，见 src/app/iconfont.css）。
 * 用法：`<Icon name="anzhiyu-icon-book" />` 或 `<Icon name="fa6-brands:github" />`。
 * 渲染为 `<i class="anzhiyufont anzhiyu-icon-xxx">`，配合 @font-face 显示矢量图标；
 * i 用 inline-flex 让伪元素字形在盒内垂直居中，与同行文字同一垂直中线。
 */
export function Icon({ name, className }: IconProps) {
    const glyphClass = resolveIconClass(name);
    if (!glyphClass) return null;

    return (
        <i
            className={cn("anzhiyufont inline-flex items-center justify-center leading-none", glyphClass, className)}
            aria-hidden="true"
        />
    );
}
