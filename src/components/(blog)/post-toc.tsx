"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

interface TocItem {
    id: string;
    text: string;
    level: number;
}

/** PC 端文章右侧常驻目录（sticky 跟随滚动），仅 /posts/ 页面渲染。
 *  collapseMode（site-config 的 sidebar.toc.collapseMode）打开时按官方口径折叠：
 *  只显示顶级标题 + 当前激活项 + 激活项的父级 + 激活项之后最多 3 个子项。
 *  hashUpdateMode（site-config 的 post.toc.hash_update_mode）为 none 时不写 URL hash（官方：replace=启用 / none=禁用）。 */
export function PostToc({
    collapseMode = false,
    hashUpdateMode = "replace",
}: {
    collapseMode?: boolean;
    hashUpdateMode?: string;
}) {
    const [tocItems, setTocItems] = useState<TocItem[]>([]);
    const [activeId, setActiveId] = useState<string>("");
    const listRef = useRef<HTMLDivElement | null>(null);
    // 上次收集结果缓存：内容没变化时不重复 setState（observer 触发很频繁）
    const itemsRef = useRef<TocItem[]>([]);
    // 当前高亮项（用 ref 记住，滚动时才能判断"变了没"并决定要不要写 hash）
    const activeRef = useRef<string>("");
    // 已缓存的正文标题节点：滚动时不再反复 querySelectorAll / getElementById
    const headingsRef = useRef<{ id: string; el: HTMLElement }[]>([]);
    // 刚点击目录触发的平滑滚动期间，跳过高亮/URL hash 的逐标题刷新（减少重渲染与 replaceState）
    const programmaticRef = useRef(false);
    const programmaticTimerRef = useRef<number | null>(null);
    // 是否允许写 URL hash：官方 post.toc.hash_update_mode，none=禁用
    const hashEnabled = hashUpdateMode !== "none";
    // 客户端路由判断：软导航（文章→首页）时服务端 x-pathname 可能不更新，
    // 这里用 usePathname 兜底，离开文章页立即隐藏目录
    const pathname = usePathname();
    const isPost = /^\/posts\/[^/]+$/.test(pathname);

    /** 从 .article-body 收集标题（跳过标题里的 # 锚点和 h1）。
     *  标题 id 由 ArticleBody 水合后客户端生成，正文也可能在流式渲染后才插入，
     *  因此本函数会被多次调用，幂等：内容未变化时不更新 state。 */
    const collectToc = useCallback(() => {
        const body = document.querySelector(".article-body");
        if (!body) return;
        const items: TocItem[] = [];
        body.querySelectorAll<HTMLElement>("h2, h3").forEach((heading) => {
            if (heading.closest("pre")) return;
            if (!heading.id) return;
            const text = Array.from(heading.childNodes)
                .filter((node) => !(node instanceof HTMLElement) || !node.classList.contains("heading-anchor"))
                .map((node) => node.textContent ?? "")
                .join("")
                .trim();
            if (!text) return;
            const level = heading.tagName === "H2" ? 2 : 3;
            items.push({ id: heading.id, text, level });
        });
        const prev = itemsRef.current;
        const same =
            prev.length === items.length && prev.every((it, i) => it.id === items[i].id && it.text === items[i].text);
        if (same) return;
        itemsRef.current = items;
        setTocItems(items);
    }, []);

    /** 点击目录项滚动到标题，并同步 URL hash（锚点可分享；hash_update_mode=none 时不写） */
    const scrollToHeading = useCallback(
        (id: string) => {
            const el = document.getElementById(id);
            if (!el) return;
            programmaticRef.current = true;
            if (programmaticTimerRef.current !== null) window.clearTimeout(programmaticTimerRef.current);
            programmaticTimerRef.current = window.setTimeout(() => {
                programmaticRef.current = false;
                programmaticTimerRef.current = null;
            }, 900);
            el.scrollIntoView({ behavior: "smooth", block: "start" });
            if (hashEnabled) history.replaceState(null, "", `#${id}`);
            activeRef.current = id;
            setActiveId(id);
        },
        [hashEnabled]
    );

    // 目录项变化后缓存对应标题元素，避免滚动监听里反复查 DOM
    useEffect(() => {
        if (!isPost) return;
        headingsRef.current = tocItems
            .map((item) => ({ id: item.id, el: document.getElementById(item.id) }))
            .filter((entry): entry is { id: string; el: HTMLElement } => entry.el !== null);
    }, [tocItems, isPost]);

    // 收集时机：
    // 1. 挂载后立即尝试一次（SSR 首屏正文已在 DOM，但标题 id 可能尚未生成）
    // 2. MutationObserver 监听正文 DOM：标题 id 生成、正文插入、软导航文章切换都会触发
    //    （debounce 后收集，避免频繁重渲染）
    // 3. 滚动兜底：正文已就绪但目录仍为空时重试（不依赖 listRef，避免空目录死锁）
    useEffect(() => {
        // 非文章页不收集、不监听（PostToc 始终渲染但仅在 /posts/ 下工作）
        if (!isPost) return;
        collectToc();

        let timer: ReturnType<typeof setTimeout> | undefined;
        let rafId = 0;
        let hashTimer = 0;
        const observer = new MutationObserver(() => {
            clearTimeout(timer);
            timer = setTimeout(collectToc, 120);
        });
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["id"] });

        const updateActive = () => {
            // 正文已出现但目录仍为空 → 重试收集（修复空目录时 listRef 为 null 导致的死锁）
            if (itemsRef.current.length === 0 && document.querySelector(".article-body")) {
                collectToc();
            }
            const entries = headingsRef.current;
            if (entries.length === 0) return;
            let current = "";
            for (const entry of entries) {
                if (entry.el.getBoundingClientRect().top <= 100) current = entry.id;
            }
            if (!current) current = entries[entries.length - 1].id;
            // 只更新高亮，不做 scrollIntoView 跟随——
            // 侧边栏不是滚动容器，scrollIntoView 会滚动整个页面，与用户滚动冲突（页面被拽住）
            if (current && current !== activeRef.current) {
                activeRef.current = current;
                setActiveId(current);
                // 滚动驱动的高亮变化同步到 URL hash（官方 post.toc.hash_update_mode=replace 的语义）
                // 连续跨多个标题时只在停下后写一次，避免滚动过程中反复 replaceState
                if (hashEnabled) {
                    window.clearTimeout(hashTimer);
                    const nextHash = `#${current}`;
                    hashTimer = window.setTimeout(() => {
                        history.replaceState(null, "", nextHash);
                    }, 120);
                }
            }
        };
        const onScroll = () => {
            if (programmaticRef.current) return;
            if (rafId) return;
            rafId = window.requestAnimationFrame(() => {
                rafId = 0;
                updateActive();
            });
        };
        const onScrollEnd = () => {
            if (!programmaticRef.current) return;
            programmaticRef.current = false;
            if (programmaticTimerRef.current !== null) {
                window.clearTimeout(programmaticTimerRef.current);
                programmaticTimerRef.current = null;
            }
        };
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("scrollend", onScrollEnd);
        return () => {
            clearTimeout(timer);
            window.clearTimeout(hashTimer);
            if (rafId) window.cancelAnimationFrame(rafId);
            if (programmaticTimerRef.current !== null) {
                window.clearTimeout(programmaticTimerRef.current);
                programmaticTimerRef.current = null;
            }
            observer.disconnect();
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("scrollend", onScrollEnd);
        };
    }, [collectToc, isPost, hashEnabled]);

    if (!isPost || tocItems.length === 0) return null;

    // 折叠模式：可见项过滤（照官方 CardToc 的算法，用标题 id 当 uniqueId）
    const activeIndex = tocItems.findIndex((item) => item.id === activeId);
    const minLevel = Math.min(...tocItems.map((item) => item.level));
    const activeItem = activeIndex >= 0 ? tocItems[activeIndex] : undefined;
    const visibleItems =
        !collapseMode || !activeItem
            ? tocItems
            : tocItems.filter((item, index) => {
                  if (item.level === minLevel) return true; // 顶级标题始终显示
                  if (item.id === activeId) return true; // 激活项
                  if (index < activeIndex && item.level < activeItem.level) return true; // 激活项的父级
                  if (index > activeIndex && index <= activeIndex + 3 && item.level > activeItem.level) return true; // 其后最多 3 个子项
                  return false;
              });

    return (
        // 只在桌面端（lg 起，此时右侧栏才并排）显示：
        // 移动端侧边栏是跟随正文纵向堆叠的，目录卡片会插在评论和正文之间，既占地方又没用
        // —— 移动端的目录入口是右下角那个悬浮按钮（floating-actions 的目录抽屉）。
        <div className="hidden soft-surface p-5 lg:block">
            {/* 标题：渐变小徽章 + 文字 */}
            <div className="mb-3 flex items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-md bg-linear-to-br from-pink-500 to-indigo-500 text-white shadow-sm">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M4 6h16" />
                        <path d="M4 12h16" />
                        <path d="M4 18h10" />
                    </svg>
                </span>
                <span className="text-sm font-semibold tracking-tight">文章目录</span>
            </div>

            {/* 目录列表：扁平列表，h2 与 h3 缩进区分，当前项高亮；目录过长时容器内滚动 */}
            <div ref={listRef} className="no-scrollbar max-h-[55vh] overflow-y-auto rounded-lg pr-1">
                <ul className="space-y-0.5">
                    {visibleItems.map((item) => (
                        <li key={item.id}>
                            <button
                                type="button"
                                data-toc-id={item.id}
                                onClick={() => scrollToHeading(item.id)}
                                className={`relative block w-full truncate rounded-md py-1.5 pr-2 text-left transition-colors ${item.level === 2 ? "pl-3 text-[13px] font-medium" : "pl-8 text-xs"
                                    } ${activeId === item.id
                                        ? "bg-linear-to-r from-primary/10 to-transparent text-primary"
                                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                                    }`}
                            >
                                {/* 当前项左侧指示条 */}
                                <span
                                    className={`absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-primary transition-all duration-200 ${activeId === item.id ? "opacity-100" : "opacity-0"
                                        }`}
                                />
                                {item.text}
                            </button>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
}
