"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, FileArchive, KeyRound, Loader2, Share2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api";
import { getShareInfoApi, shareDownloadUrl, verifySharePasswordApi, type ShareInfo } from "@/lib/api-share";

/**
 * 分享下载页（`/share/{id}`，与官方主题同名路由）。
 *
 * 流程（后端实测 2026-12-06）：
 *   1. `GET /api/share/{id}` 拿详情；不带密码的分享这一步就有 `files`
 *   2. 带密码的分享 `requires_password=true` 且 `files` 为空 → 先
 *      `POST /api/share/verify-password` 换 `token`（即 sign），再带 `?sign=` 重新取详情
 *   3. 下载走 `/api/share/{id}/download/{fileId}?sign=`，由同源路由转发二进制
 *
 * 远端的「分享不存在」是 HTTP 200 + `code: 404`，所以这里按 `code` 判，不看状态码。
 */
function formatSize(bytes: number): string {
    if (!bytes || bytes <= 0) return "—";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function formatTime(iso: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function SharePage({ shareId }: { shareId: string }) {
    const [info, setInfo] = useState<ShareInfo | null>(null);
    const [sign, setSign] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [password, setPassword] = useState("");
    const [verifying, setVerifying] = useState(false);
    const [passwordError, setPasswordError] = useState<string | null>(null);
    const [fatal, setFatal] = useState<string | null>(null);

    const load = useCallback(
        async (nextSign: string | null) => {
            setLoading(true);
            try {
                const data = await getShareInfoApi(shareId, nextSign ?? undefined);
                setInfo(data);
                setFatal(null);
            } catch (error) {
                if (error instanceof ApiError) {
                    setFatal(error.message || "分享不存在或已失效");
                } else {
                    setFatal("分享加载失败，请稍后重试");
                }
            } finally {
                setLoading(false);
            }
        },
        [shareId]
    );

    useEffect(() => {
        // 用 setTimeout(0) 包一层：直接在 effect 体里调用会同步 setState，
        // 触发 react-hooks/set-state-in-effect（本项目惯用的规避写法）
        const timer = window.setTimeout(() => void load(null), 0);
        return () => window.clearTimeout(timer);
    }, [load]);

    const unlock = async () => {
        const value = password.trim();
        if (!value || verifying) return;
        setVerifying(true);
        setPasswordError(null);
        try {
            const token = await verifySharePasswordApi(shareId, value);
            setSign(token);
            await load(token);
            setPassword("");
        } catch (error) {
            setPasswordError(error instanceof ApiError ? error.message : "密码校验失败");
        } finally {
            setVerifying(false);
        }
    };

    if (loading && !info) {
        return (
            <div className="flex min-h-[40vh] items-center justify-center">
                <Loader2 className="size-6 animate-spin text-muted-foreground" aria-hidden />
                <span className="sr-only">分享加载中…</span>
            </div>
        );
    }

    if (fatal) {
        return (
            <div className="mx-auto flex min-h-[40vh] max-w-md flex-col items-center justify-center gap-3 text-center">
                <Share2 className="size-8 text-muted-foreground" aria-hidden />
                <h1 className="editorial-serif text-2xl font-semibold">分享不可用</h1>
                <p className="text-sm text-muted-foreground">{fatal}</p>
            </div>
        );
    }

    if (!info) return null;

    if (info.is_expired) {
        return (
            <div className="mx-auto flex min-h-[40vh] max-w-md flex-col items-center justify-center gap-3 text-center">
                <FileArchive className="size-8 text-muted-foreground" aria-hidden />
                <h1 className="editorial-serif text-2xl font-semibold">分享已过期</h1>
                <p className="text-sm text-muted-foreground">请联系分享者重新生成链接。</p>
            </div>
        );
    }

    const needPassword = info.requires_password && info.files.length === 0;

    return (
        <div className="mx-auto w-full max-w-[720px]">
            {/* 眉线 + 标题（与全站编辑部样式一致） */}
            <div className="flex items-baseline justify-between gap-4 border-b border-border/70 pb-2 font-mono text-[11px] tabular-nums text-muted-foreground">
                <span>文件分享</span>
                <span>{info.files.length} 个文件</span>
            </div>
            <h1 className="editorial-serif mt-6 text-4xl leading-[1.1] font-bold tracking-tight sm:text-5xl">
                {needPassword ? "需要密码" : "分享的文件"}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span>创建于 {formatTime(info.created_at)}</span>
                <span>已下载 {info.download_count} 次</span>
                {info.download_limit ? <span>上限 {info.download_limit} 次</span> : null}
                {info.creator_name ? <span>来自 {info.creator_name}</span> : null}
            </div>
            <div className="mt-6 border-t-2 border-foreground/85" />
            <div className="mt-1 border-t border-border/70" />

            {needPassword ? (
                <div className="mt-8 max-w-sm">
                    <p className="mb-3 flex items-center gap-2 text-sm text-muted-foreground">
                        <KeyRound className="size-4" aria-hidden />
                        这个分享设了密码，输入后即可查看文件
                    </p>
                    <div className="flex gap-2">
                        <Input
                            type="password"
                            autoFocus
                            value={password}
                            placeholder="访问密码"
                            onChange={(e) => setPassword(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === "Enter") void unlock();
                            }}
                        />
                        <Button size="sm" disabled={verifying || !password.trim()} onClick={() => void unlock()}>
                            {verifying ? <Loader2 className="size-3.5 animate-spin" /> : null}
                            解锁
                        </Button>
                    </div>
                    {passwordError && <p className="mt-2 text-xs text-destructive">{passwordError}</p>}
                </div>
            ) : info.files.length === 0 ? (
                <p className="mt-8 text-sm text-muted-foreground">这个分享里没有可下载的文件。</p>
            ) : (
                <ul className="mt-8 divide-y divide-border/60">
                    {info.files.map((file) => (
                        <li key={file.id} className="flex items-center gap-3 py-4">
                            <FileArchive className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                            <div className="min-w-0 flex-1">
                                <div className="truncate text-sm font-medium">{file.name}</div>
                                <div className="mt-0.5 text-xs text-muted-foreground">
                                    {/* type: 1 = 文件，2 = 文件夹（后端把文件夹也当分享项返回，下载不了） */}
                                    {file.type !== 1 ? "文件夹" : formatSize(file.size)} · {formatTime(file.updated_at)}
                                </div>
                            </div>
                            {file.type === 1 ? (
                                <a
                                    href={shareDownloadUrl(shareId, file.id, sign ?? undefined)}
                                    className="inline-flex shrink-0 items-center gap-1.5 border border-border px-3 py-1.5 text-xs transition-colors hover:border-primary hover:text-primary"
                                    download
                                >
                                    <Download className="size-3.5" aria-hidden />
                                    下载
                                </a>
                            ) : (
                                <span className="shrink-0 text-xs text-muted-foreground/70">不提供下载</span>
                            )}
                        </li>
                    ))}
                </ul>
            )}

            {info.show_readme && info.readme_content ? (
                <div className="mt-8 whitespace-pre-wrap border-t border-border/60 pt-4 text-sm leading-relaxed text-muted-foreground">
                    {info.readme_content}
                </div>
            ) : null}
        </div>
    );
}
