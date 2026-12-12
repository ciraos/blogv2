"use client";

import { useEffect, useRef, useState } from "react";

interface LinkAvatarProps {
    src: string;
    alt: string;
    /** 图片加载失败时回调（父组件切换到首字头像兜底） */
    onError?: () => void;
}

/**
 * 友链头像：加载失败时由父组件兜底显示「渐变底色 + 首字」。
 *
 * 除了 `onError`，挂载后还要补一次「已经失败过」的检查：
 * 头像是 SSR 出来的 `<img>`，如果请求在水合完成**之前**就 404 了，
 * 那个 error 事件没有监听器接收，页面会一直停在裂图上（实测
 * `/api/f/zQTYH/…jpeg`、`/api/f/EsCe4/…png` 这两张死图就是这样）。
 */
export function LinkAvatar({ src, alt, onError }: LinkAvatarProps) {
    const [failed, setFailed] = useState(false);
    const imgRef = useRef<HTMLImageElement>(null);

    useEffect(() => {
        const el = imgRef.current;
        if (!el) return;
        const timer = window.setTimeout(() => {
            if (el.complete && el.naturalWidth === 0) {
                setFailed(true);
                onError?.();
            }
        }, 0);
        return () => window.clearTimeout(timer);
    }, [onError]);

    if (failed) {
        return null;
    }

    return (
        <div className="link-avatar size-10 shrink-0 overflow-hidden rounded-full border bg-muted sm:size-12">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
                ref={imgRef}
                src={src}
                alt={alt}
                className="h-full w-full object-cover"
                loading="lazy"
                onError={() => {
                    // 失败后本组件渲染 null，并通知父组件显示首字兜底
                    setFailed(true);
                    onError?.();
                }}
            />
        </div>
    );
}
