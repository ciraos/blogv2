/**
 * 文章分享海报生成（Canvas + 二维码）。
 *
 * 只在浏览器里按需调用（分享弹窗打开时），不参与服务端渲染。
 * 参考官方主题的 poster-generator，配色/排版改了这里，没改文案逻辑。
 */

import QRCode from "qrcode";

export interface PosterConfig {
    /** 文章标题 */
    title: string;
    /** 文章简介（summaries[0]） */
    description?: string;
    /** 作者名称 */
    author: string;
    /** 作者头像 URL */
    authorAvatar?: string;
    /** 站点名称 */
    siteName?: string;
    /** 站点副标题 */
    siteSubtitle?: string;
    /** 文章完整 URL */
    articleUrl: string;
    /** 文章封面图 URL */
    coverImage?: string;
    /** 发布时间（已格式化） */
    publishDate?: string;
}

/** 站点托管媒体路径前缀（与 resolveAssetUrl / next.config rewrites 保持一致） */
const SITE_MEDIA_PREFIXES = ["/api/f/", "/api/pro/f/", "/api/pro/images/", "/static/", "/needcache/"];

/**
 * 把站点托管的绝对地址改写成同源相对路径，避免画布读图时被跨域拦住。
 * 其它外链（cravatar、第三方图床）保持原样。
 */
function toSameOriginImageSrc(src?: string | null): string | undefined {
    if (!src) return undefined;
    const value = src.trim();
    if (!value) return undefined;
    if (value.startsWith("/")) return value;
    try {
        const url = new URL(value, window.location.origin);
        if (url.origin === window.location.origin) return url.href;
        if (SITE_MEDIA_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
            return url.pathname + url.search;
        }
    } catch {
        // 非法地址：原样交给 img，加载失败会走兜底
    }
    return value;
}

function loadImage(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`图片加载失败：${url}`));
        img.src = url;
    });
}

function drawCircleAvatar(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    image: HTMLImageElement
) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(image, x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
}

/** 文字换行，超出 maxLines 时截断并加省略号；返回最后一行的 y 坐标 */
function wrapText(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxWidth: number,
    lineHeight: number,
    maxLines?: number
): number {
    const chars = Array.from(text);
    let line = "";
    let currentY = y;
    let lineCount = 1;

    const pushLine = (value: string, lineY: number) => {
        ctx.fillText(value, x, lineY);
    };

    for (let i = 0; i < chars.length; i++) {
        const testLine = line + chars[i];
        if (ctx.measureText(testLine).width > maxWidth && line.length > 0) {
            if (maxLines && lineCount >= maxLines) {
                let last = line;
                while (last.length > 0 && ctx.measureText(`${last}…`).width > maxWidth) {
                    last = last.slice(0, -1);
                }
                pushLine(`${last}…`, currentY);
                return currentY;
            }
            pushLine(line, currentY);
            line = chars[i];
            lineCount++;
            currentY += lineHeight;
        } else {
            line = testLine;
        }
    }
    if (line.length > 0) pushLine(line, currentY);
    return currentY;
}

function roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number
) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
}

const FONT_SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif";
const FONT_SERIF = "'Noto Serif SC', 'Songti SC', 'SimSun', Georgia, serif";

/**
 * 生成文章分享海报，返回 PNG 的 data URL。
 */
export async function generatePoster(config: PosterConfig): Promise<string> {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("无法创建 Canvas 上下文");

    const width = 750;
    const height = 1000;
    canvas.width = width;
    canvas.height = height;

    const bgColor = "#f7f5f1";
    const textColor = "#1f1f1f";
    const secondaryTextColor = "#6b6b6b";
    const lineColor = "#ddd8ce";
    const accentColor = "#1f1f1f";

    // 背景
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, width, height);

    // 封面（有图就铺满顶部 420px；没图/加载失败就画一条墨色渐变封面）
    let coverY = 0;
    const coverHeight = 420;
    const coverSrc = toSameOriginImageSrc(config.coverImage);
    if (coverSrc) {
        try {
            const coverImg = await loadImage(coverSrc);
            const imgAspect = coverImg.width / coverImg.height;
            const targetAspect = width / coverHeight;
            let sx = 0;
            let sy = 0;
            let sw = coverImg.width;
            let sh = coverImg.height;
            if (imgAspect > targetAspect) {
                sw = coverImg.height * targetAspect;
                sx = (coverImg.width - sw) / 2;
            } else {
                sh = coverImg.width / targetAspect;
                sy = (coverImg.height - sh) / 2;
            }
            ctx.drawImage(coverImg, sx, sy, sw, sh, 0, coverY, width, coverHeight);
            coverY += coverHeight;
        } catch {
            // 封面加载失败：落到下面的默认渐变
        }
    }
    if (coverY === 0) {
        const gradient = ctx.createLinearGradient(0, 0, width, coverHeight);
        gradient.addColorStop(0, "#222222");
        gradient.addColorStop(1, "#4a4a4a");
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, coverHeight);

        // 渐变上放站点名，避免空白
        ctx.fillStyle = "rgba(255,255,255,0.92)";
        ctx.font = `600 34px ${FONT_SERIF}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "bottom";
        ctx.fillText(config.siteName || config.author, 48, coverHeight - 44);
        coverY = coverHeight;
    }

    const padding = 48;
    const contentMaxWidth = width - padding * 2;

    // 标题
    ctx.fillStyle = textColor;
    ctx.font = `700 44px ${FONT_SERIF}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    const titleLineHeight = 60;
    const titleStartY = coverY + 44;
    let cursorY = wrapText(ctx, config.title || "未命名文章", padding, titleStartY, contentMaxWidth, titleLineHeight, 4);

    // 摘要
    const footerLineY = height - 196;
    if (config.description) {
        cursorY += 26;
        const descFont = `22px ${FONT_SANS}`;
        const descLineHeight = 36;
        ctx.fillStyle = secondaryTextColor;
        ctx.font = descFont;
        const availableHeight = footerLineY - cursorY - 28;
        const maxDescLines = Math.max(1, Math.floor(availableHeight / descLineHeight));
        if (maxDescLines > 0 && availableHeight > descLineHeight * 0.6) {
            wrapText(ctx, config.description, padding, cursorY, contentMaxWidth, descLineHeight, maxDescLines);
        }
    }

    // 底部分割线
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padding, footerLineY);
    ctx.lineTo(width - padding, footerLineY);
    ctx.stroke();

    // 底部：二维码（右侧） + 头像 / 站点信息（左侧）
    const qrSize = 124;
    const qrX = width - padding - qrSize;
    const qrY = footerLineY + 26;

    try {
        const qrDataUrl = await QRCode.toDataURL(config.articleUrl, {
            width: 372,
            margin: 1,
            color: { dark: "#000000", light: "#ffffff" },
        });
        const qrImg = await loadImage(qrDataUrl);
        ctx.fillStyle = "#ffffff";
        roundRect(ctx, qrX - 4, qrY - 4, qrSize + 8, qrSize + 8, 8);
        ctx.fill();
        ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
        ctx.strokeStyle = lineColor;
        roundRect(ctx, qrX - 4, qrY - 4, qrSize + 8, qrSize + 8, 8);
        ctx.stroke();

        ctx.fillStyle = secondaryTextColor;
        ctx.font = `16px ${FONT_SANS}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText("扫码阅读全文", qrX + qrSize / 2, qrY + qrSize + 12);
    } catch {
        throw new Error("生成二维码失败");
    }

    // 头像
    const avatarSize = 56;
    const avatarX = padding;
    const infoCenterY = qrY + 48;
    const avatarY = infoCenterY - avatarSize / 2;
    const avatarSrc = toSameOriginImageSrc(config.authorAvatar);
    let avatarDrawn = false;
    if (avatarSrc) {
        try {
            const avatarImg = await loadImage(avatarSrc);
            drawCircleAvatar(ctx, avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, avatarImg);
            avatarDrawn = true;
        } catch {
            // 头像失败就用下面兜底圆
        }
    }
    if (!avatarDrawn) {
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = `600 24px ${FONT_SERIF}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(Array.from(config.author || config.siteName || "博")[0] ?? "博", avatarX + avatarSize / 2, avatarY + avatarSize / 2 + 1);
    }

    // 站点名 + 副标题（限制在二维码左侧的宽度里）
    const textX = avatarX + avatarSize + 18;
    const textMaxWidth = qrX - textX - 22;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";

    const siteName = config.siteName || config.author;
    ctx.fillStyle = textColor;
    ctx.font = `700 26px ${FONT_SERIF}`;
    let displaySiteName = siteName;
    while (displaySiteName.length > 1 && ctx.measureText(displaySiteName).width > textMaxWidth) {
        displaySiteName = displaySiteName.slice(0, -1);
    }
    ctx.fillText(displaySiteName, textX, infoCenterY - 30);

    const subtitle = config.siteSubtitle || "";
    if (subtitle) {
        ctx.fillStyle = secondaryTextColor;
        ctx.font = `18px ${FONT_SANS}`;
        let displaySubtitle = subtitle;
        while (displaySubtitle.length > 1 && ctx.measureText(displaySubtitle).width > textMaxWidth) {
            displaySubtitle = displaySubtitle.slice(0, -1);
        }
        ctx.fillText(displaySubtitle, textX, infoCenterY + 4);
    }

    if (config.publishDate) {
        ctx.fillStyle = secondaryTextColor;
        ctx.font = `16px ${FONT_SANS}`;
        ctx.fillText(config.publishDate, textX, infoCenterY + 32);
    }

    return canvas.toDataURL("image/png", 1.0);
}

/** 下载海报（a[download] 触发浏览器保存） */
export function downloadPoster(dataUrl: string, filename = "poster.png") {
    const link = document.createElement("a");
    link.download = filename;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
