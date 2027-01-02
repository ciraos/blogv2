import type { ReactNode } from "react";
import parse, { htmlToDOM, type DOMNode, type Element } from "html-react-parser";

// 后端「系统设置 → 自定义代码注入」HTML 片段的渲染器，口径参考官方前端
// anheyu-app-frontend 的 src/lib/custom-html.tsx：
//   - CUSTOM_HEADER_HTML 只保留合法 head 标签（meta/link/script/style/base/title/noscript），
//     其余标签（iframe/div 等）静默丢弃，避免错放到 head 的节点造成滥用；
//   - CUSTOM_FOOTER_HTML 允许常规 HTML，但剥离非 script 标签上的 on* 内联事件与 javascript: 协议
//     （管理员信任边界下的深度防御，即使配置被篡改也不会直接执行内联脚本）。
// 注入位置：四个根布局（(blog)/(auth)/music/admin）的 <head> 与 </body> 前；
// 哪个页面不该显示某段自定义内容（例如后台不显示挂件），由片段里的 JS 自行按 location 判断。

// 允许出现在 <head> 中的标签集合。
const HEAD_ALLOWED_TAGS = new Set(["meta", "link", "script", "style", "base", "title", "noscript"]);

// 这些 head 标签的子节点应为原始文本（CSS/JS/标题），不能用空节点替换，
// 否则 html-react-parser 的 replace 会把 <style> 内文本当成「多余节点」清空。
const HEAD_TAGS_WITH_RAW_TEXT_CHILD = new Set(["style", "script", "title", "noscript"]);

// footer 注入时禁止的 URL 协议（避免 <a href="javascript:..."> 这类写法）。
const DANGEROUS_URL_ATTR = new Set(["href", "src", "action", "formaction"]);
const DANGEROUS_URL_PROTOCOL = /^\s*javascript:/i;

// 中文输入法常把尖括号打成全角 `＜` / `‹` / `＞`，粘贴进后台后标签不生效甚至会解析出非法标签名；
// 开合标签都归一成 ASCII 尖括号。收尾的 `＞` 只替换「标签内部」的那一个，避免误伤正文里的全角大于号。
const INVALID_OPEN_BRACKET_REGEX = /[‹＜]\s*(?=(?:\/)?[a-zA-Z!])/g;
const INVALID_CLOSE_BRACKET_REGEX = /(<\/?[a-zA-Z][^<>]*?)＞/g;

const SCRIPT_TAG_REGEX = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
const ATTR_REGEX = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

// 无结束标签的空元素 / 原始文本元素（序列化 footer HTML 用）
const VOID_ELEMENTS = new Set([
    "area", "base", "br", "col", "embed", "hr", "img", "input",
    "link", "meta", "param", "source", "track", "wbr",
]);
const RAW_TEXT_ELEMENTS = new Set(["script", "style"]);

/** 归一化自定义 HTML：统一换行、全角尖括号改回半角、去首尾空白。 */
export function normalizeCustomHtml(html: string): string {
    return html
        .replace(/\r\n/g, "\n")
        .replace(INVALID_OPEN_BRACKET_REGEX, "<")
        .replace(INVALID_CLOSE_BRACKET_REGEX, "$1>")
        .trim();
}

/** 是否元素节点。domhandler 把 <script> / <style> 的 type 分别标成 "script" / "style"（不是 "tag"）。 */
function isTagNode(node: DOMNode): node is Element {
    const type = (node as { type?: string }).type;
    return type === "tag" || type === "script" || type === "style";
}

/** 解析标签属性串（布尔属性记为 true）。 */
function parseTagAttrs(raw: string): Record<string, string | true> {
    const attrs: Record<string, string | true> = {};
    ATTR_REGEX.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = ATTR_REGEX.exec(raw))) {
        const name = match[1].toLowerCase();
        if (!name || name === "/") continue;
        attrs[name] = match[2] ?? match[3] ?? match[4] ?? true;
    }
    return attrs;
}

function escapeClosingScript(code: string): string {
    return code.replace(/<\/script/gi, "<\\/script");
}

/**
 * 「`<script src="..." onload="...">`」这类写法经 React 渲染时，字符串形式的 onload / onerror
 * 会被 React 当作非法事件属性直接丢掉（实测 React 只警告并丢弃），导致外部脚本加载完没人调用初始化。
 * 这里把它改写成等价的内联加载器：动态创建 script 并挂 onload / onerror 再插入。
 */
function rewriteExternalScriptsWithHandlers(html: string): string {
    return html.replace(SCRIPT_TAG_REGEX, (whole, rawAttrs: string, code: string) => {
        const attrs = parseTagAttrs(rawAttrs);
        const src = attrs.src;
        const onload = attrs.onload;
        const onerror = attrs.onerror;
        if (typeof src !== "string" || (typeof onload !== "string" && typeof onerror !== "string")) {
            return whole;
        }

        // 复制其余需要保留的属性（排除 src / onload / onerror / async / defer：由加载器自己处理）
        const extraAttrs: Record<string, string> = {};
        for (const [name, value] of Object.entries(attrs)) {
            if (name === "src" || name === "onload" || name === "onerror" || name === "async" || name === "defer") continue;
            if (typeof value === "string") extraAttrs[name] = value;
        }

        const loader = [
            "(function(){",
            "var s=document.createElement('script');",
            `s.src=${JSON.stringify(src)};`,
            "s.async=true;",
            Object.keys(extraAttrs).length
                ? `var a=${JSON.stringify(extraAttrs)};for(var k in a){s.setAttribute(k,a[k]);}`
                : "",
            typeof onload === "string" ? `s.onload=function(){${onload}\n};` : "",
            typeof onerror === "string" ? `s.onerror=function(){${onerror}\n};` : "",
            "(document.head||document.body||document.documentElement).appendChild(s);",
            "})();",
        ].join("");

        // 原来的内联脚本内容一并保留（有 src 时浏览器会忽略内联内容，保持原行为）
        const inlineCode = code.trim();
        const replacement = `<script>${escapeClosingScript(loader)}</script>`;
        return inlineCode ? `${replacement}<script>${code}</script>` : replacement;
    });
}

/**
 * 渲染 <head> 自定义片段（CUSTOM_HEADER_HTML）。
 * - 非白名单标签直接丢弃（返回空 fragment）；
 * - 非元素节点（纯文本 / 注释 / doctype）也丢弃，避免多余文本节点被注入 head。
 */
export function renderCustomHeadHtml(html?: string | null): ReactNode {
    const normalizedHtml = normalizeCustomHtml(html ?? "");
    if (!normalizedHtml) {
        return null;
    }

    return parse(rewriteExternalScriptsWithHandlers(normalizedHtml), {
        trim: true,
        replace(domNode: DOMNode) {
            if (isTagNode(domNode)) {
                return HEAD_ALLOWED_TAGS.has(domNode.name) ? undefined : <></>;
            }
            if ((domNode as { type?: string }).type === "text") {
                const parent = (domNode as { parent?: unknown }).parent;
                if (parent && isTagNode(parent as DOMNode) && HEAD_TAGS_WITH_RAW_TEXT_CHILD.has((parent as Element).name)) {
                    return undefined;
                }
            }
            return <></>;
        },
    });
}

/** 序列化属性：剥离危险属性 / 协议，并把值转义后输出为 ` name="value"`。 */
function serializeAttrs(tagName: string, attribs: Record<string, string> | undefined): string {
    if (!attribs) return "";
    let out = "";
    for (const [rawName, rawValue] of Object.entries(attribs)) {
        const name = rawName.toLowerCase();
        const value = rawValue ?? "";
        if (name.startsWith("on")) {
            // 非 script 标签剥离所有 on* 内联事件；script 只保留 onload / onerror
            // （外部脚本加载完做初始化，例如 sakana 挂件：<script src=... onload="initSakanaWidget()">）
            const allowedOnScript = tagName === "script" && (name === "onload" || name === "onerror");
            if (!allowedOnScript) continue;
        }
        if (DANGEROUS_URL_ATTR.has(name) && DANGEROUS_URL_PROTOCOL.test(value)) continue;
        const escaped = value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
        out += ` ${name}="${escaped}"`;
    }
    return out;
}

function escapeHtmlText(text: string): string {
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

type DomLike = {
    type?: string;
    name?: string;
    data?: string;
    attribs?: Record<string, string>;
    children?: DomLike[];
};

/** 把 htmlparser2 的节点树重新序列化回 HTML 字符串（同时完成属性清洗）。 */
function serializeNode(node: DomLike): string {
    const type = node.type;
    if (type === "text") {
        return escapeHtmlText(node.data ?? "");
    }
    if (type === "comment") {
        return `<!--${node.data ?? ""}-->`;
    }
    if (type === "tag" || type === "script" || type === "style") {
        const name = (node.name ?? "").toLowerCase();
        const attrs = serializeAttrs(name, node.attribs);
        if (VOID_ELEMENTS.has(name)) {
            return `<${name}${attrs}>`;
        }
        if (RAW_TEXT_ELEMENTS.has(name)) {
            // script / style 内容是原始文本，不转义实体
            let raw = "";
            for (const child of node.children ?? []) raw += child.data ?? "";
            return `<${name}${attrs}>${raw}</${name}>`;
        }
        return `<${name}${attrs}>${serializeNodes(node.children)}</${name}>`;
    }
    // doctype / cdata 等直接丢弃
    return "";
}

function serializeNodes(nodes: DomLike[] | undefined): string {
    if (!nodes) return "";
    let out = "";
    for (const node of nodes) out += serializeNode(node);
    return out;
}

/**
 * 清洗 body 自定义 HTML（footer / 文章顶部底部），返回可安全直出的 HTML 字符串：
 *   - 非 script 标签剥离 on* 内联事件、剥离 javascript: 协议的 URL 属性；
 *   - script 标签保留 onload / onerror（外部脚本加载完回调，官方常见用法）。
 *
 * 渲染交给 components/custom-html-block.tsx（memo + dangerouslySetInnerHTML），
 * 这样 router.refresh() 重跑布局时不会把注入脚本挂载的 DOM 冲掉。
 */
export function sanitizeCustomBodyHtml(html?: string | null): string {
    const normalized = normalizeCustomHtml(html ?? "");
    if (!normalized) return "";
    const dom = htmlToDOM(normalized) as unknown as DomLike[];
    return serializeNodes(dom);
}
