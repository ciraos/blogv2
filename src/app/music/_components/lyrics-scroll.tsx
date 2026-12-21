"use client";

import { useCallback, useEffect, useRef } from "react";

import { cn } from "@/lib/utils";
import type { LyricLine } from "@/types/music";
import styles from "../music.module.css";

/** 用户手动滚动歌词后，多久恢复自动跟随当前行 */
const RESUME_DELAY_MS = 4000;
/** 程序滚动（smooth）期间忽略 scroll 事件并把它判断为「非用户滚动」的窗口 */
const PROGRAMMATIC_SCROLL_WINDOW_MS = 900;

/**
 * 歌词滚动区：
 *  - 当前行变化时自动把它滚到容器正中（用户手动滚动后暂停跟随，4 秒无操作自动恢复）；
 *  - 点击任意一行跳转到该行对应的时间点（onSeek）；
 *  - 上下留白沿用 music.module.css 的 .lyricsScrollContent 响应式 padding。
 */
export function LyricsScroll({
    lyrics,
    currentIndex,
    dominantColor,
    onSeek,
}: {
    lyrics: LyricLine[];
    currentIndex: number;
    dominantColor: string;
    /** 点击歌词行时回调该行时间（秒） */
    onSeek?: (time: number) => void;
}) {
    const containerRef = useRef<HTMLDivElement>(null);
    const currentIndexRef = useRef(currentIndex);
    const programmaticRef = useRef(false);
    const programmaticTimerRef = useRef<number | null>(null);
    const userPausedRef = useRef(false);
    const resumeTimerRef = useRef<number | null>(null);

    useEffect(() => {
        currentIndexRef.current = currentIndex;
    }, [currentIndex]);

    const scrollToIndex = useCallback((index: number, behavior: ScrollBehavior = "smooth") => {
        const container = containerRef.current;
        if (!container || index < 0) return;
        const line = container.querySelector<HTMLElement>(`[data-index="${index}"]`);
        if (!line) return;
        const top = line.offsetTop - container.clientHeight / 2 + line.offsetHeight / 2;
        programmaticRef.current = true;
        if (programmaticTimerRef.current !== null) window.clearTimeout(programmaticTimerRef.current);
        programmaticTimerRef.current = window.setTimeout(() => {
            programmaticRef.current = false;
            programmaticTimerRef.current = null;
        }, PROGRAMMATIC_SCROLL_WINDOW_MS);
        container.scrollTo({ top: Math.max(0, top), behavior });
    }, []);

    // 当前行变化：未处于手动浏览状态时自动跟随到中间
    useEffect(() => {
        if (userPausedRef.current) return;
        scrollToIndex(currentIndex);
    }, [currentIndex, lyrics.length, scrollToIndex]);

    // 监听用户滚动（滚轮 / 触摸 / 拖动滚动条），暂停自动跟随并延时恢复
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const pauseAutoFollow = () => {
            userPausedRef.current = true;
            if (resumeTimerRef.current !== null) window.clearTimeout(resumeTimerRef.current);
            resumeTimerRef.current = window.setTimeout(() => {
                userPausedRef.current = false;
                resumeTimerRef.current = null;
                scrollToIndex(currentIndexRef.current);
            }, RESUME_DELAY_MS);
        };

        const onScroll = () => {
            if (programmaticRef.current) return;
            pauseAutoFollow();
        };
        const onWheel = () => pauseAutoFollow();
        const onTouchStart = () => pauseAutoFollow();
        const onTouchMove = () => pauseAutoFollow();

        container.addEventListener("wheel", onWheel, { passive: true });
        container.addEventListener("touchstart", onTouchStart, { passive: true });
        container.addEventListener("touchmove", onTouchMove, { passive: true });
        container.addEventListener("scroll", onScroll, { passive: true });
        return () => {
            container.removeEventListener("wheel", onWheel);
            container.removeEventListener("touchstart", onTouchStart);
            container.removeEventListener("touchmove", onTouchMove);
            container.removeEventListener("scroll", onScroll);
            if (resumeTimerRef.current !== null) window.clearTimeout(resumeTimerRef.current);
            if (programmaticTimerRef.current !== null) window.clearTimeout(programmaticTimerRef.current);
        };
    }, [scrollToIndex]);

    /** 点击歌词：跳到对应时间并把它滚到正中；同时恢复自动跟随 */
    const handleLineClick = (index: number, time: number) => {
        if (resumeTimerRef.current !== null) {
            window.clearTimeout(resumeTimerRef.current);
            resumeTimerRef.current = null;
        }
        userPausedRef.current = false;
        onSeek?.(time);
        scrollToIndex(index);
    };

    return (
        <div
            ref={containerRef}
            className={styles.lyricsScroll}
            style={{ "--dominant-color": dominantColor } as React.CSSProperties}
        >
            <div className={styles.lyricsScrollContent}>
                {lyrics.length === 0 ? (
                    <div className={cn(styles.lyricItem, styles.noLyrics)}>
                        <div className={styles.lyricText}>♪ 暂无歌词 ♪</div>
                    </div>
                ) : (
                    lyrics.map((line, index) => (
                        <div
                            key={`${line.time}-${index}`}
                            data-index={index}
                            role="button"
                            tabIndex={0}
                            aria-label={`跳转到 ${Math.floor(line.time / 60)}:${String(Math.floor(line.time % 60)).padStart(2, "0")} 的歌词`}
                            onClick={() => handleLineClick(index, line.time)}
                            onKeyDown={(event) => {
                                if (event.key === "Enter" || event.key === " ") {
                                    event.preventDefault();
                                    handleLineClick(index, line.time);
                                }
                            }}
                            className={cn(
                                styles.lyricItem,
                                index === currentIndex
                                    ? styles.isCurrent
                                    : index < currentIndex
                                        ? styles.isPassed
                                        : styles.isUpcoming
                            )}
                        >
                            <div className={styles.lyricText}>{line.text}</div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
