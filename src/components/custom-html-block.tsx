"use client";

import { memo } from "react";

interface CustomHtmlBlockProps {
    /** 已完成清洗的自定义 HTML 字符串 */
    html: string;
    id?: string;
    className?: string;
    /** 外层用 display:contents（footer 注入用，不引入额外盒模型） */
    contents?: boolean;
    "data-custom-post-html"?: "top" | "bottom";
}

/**
 * 后台「自定义代码注入」的 HTML 容器（footer 全站注入 / 文章顶部、底部 HTML）。
 *
 * 为什么必须是 memo 包住的客户端组件：
 *  - 用 dangerouslySetInnerHTML 直出，脚本在 SSR 阶段原生执行，React 不校验/不接管容器内部节点；
 *  - 前台 LiveRefresher 每 60s（以及唤醒、配置广播）会 router.refresh() 重跑根布局；
 *    如果按普通服务端组件渲染，刷新时 React 会把容器 innerHTML 按 props 重新写一遍 ——
 *    注入脚本挂出来的 DOM（例如 sakana 挂件）会被清空，且 innerHTML 里重写的 <script> 不会再次执行。
 *    memo 在 html 字符串不变时直接跳过重渲染，React 就不会碰容器内部，挂件得以一直保留。
 */
export const CustomHtmlBlock = memo(function CustomHtmlBlock({
    html,
    id,
    className,
    contents,
    ...rest
}: CustomHtmlBlockProps) {
    const value = html.trim();
    if (!value) return null;
    return (
        <div
            id={id}
            className={className}
            style={contents ? { display: "contents" } : undefined}
            suppressHydrationWarning
            {...rest}
            dangerouslySetInnerHTML={{ __html: value }}
        />
    );
});
