/**
 * 友链「首字印记」：没有 logo（或 logo 挂了、或数据里填的是 404 占位图）时，
 * 用「渐变底色 + 网站名第一个字」代替那个统一的灰头像。
 *
 * 颜色不是随机的：按友链 id 做 FNV-1a 散列取一套渐变，所以同一条友链
 * 在前台卡片和后台表格里永远是同一个颜色，刷新也不会变。
 * （`hash*31` 对连号 id 会退化成整齐循环，这里沿用项目里其它色板的 FNV-1a 口径。）
 *
 * 前台 [link-card](../components/(blog)/link-card.tsx) 与后台
 * [friends-table](../components/admin/friends-table.tsx) 共用这一份，避免两处色板漂移。
 */
const INITIAL_TONES = [
    "linear-gradient(135deg, #fbbf24, #d97706)",
    "linear-gradient(135deg, #2dd4bf, #0d9488)",
    "linear-gradient(135deg, #fb7185, #e11d48)",
    "linear-gradient(135deg, #a78bfa, #7c3aed)",
    "linear-gradient(135deg, #34d399, #059669)",
    "linear-gradient(135deg, #38bdf8, #0284c7)",
    "linear-gradient(135deg, #fb923c, #ea580c)",
    "linear-gradient(135deg, #a3e635, #65a30d)",
] as const;

/** id → 色板下标（FNV-1a，稳定且对连号 id 不退化） */
export function linkInitialToneIndex(id: number | string): number {
    const key = String(id);
    let hash = 2166136261 >>> 0;
    for (let i = 0; i < key.length; i += 1) {
        hash ^= key.charCodeAt(i);
        hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash % INITIAL_TONES.length;
}

/** 首字：按「码点」取第一个字符（emoji / 生僻字不会被切成半个代理对） */
export function linkInitialOf(name: string): string {
    const first = Array.from(name.trim())[0];
    return first ? first.toUpperCase() : "?";
}

export function LinkInitialMark({
    id,
    name,
    className = "size-10",
}: {
    id: number | string;
    name: string;
    /** 尺寸与字号由调用方给：前台卡片 `size-12 text-base`，后台表格 `size-8 text-xs` */
    className?: string;
}) {
    return (
        <span
            aria-hidden="true"
            className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white/95 ring-1 ring-black/10 dark:ring-white/15 ${className}`}
            style={{ backgroundImage: INITIAL_TONES[linkInitialToneIndex(id)] }}
        >
            {linkInitialOf(name)}
        </span>
    );
}
