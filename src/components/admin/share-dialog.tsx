"use client";

import { useState } from "react";
import { Check, Copy, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createShareApi, type ShareCreateResult } from "@/lib/api-share";

/**
 * 文件分享对话框（文件管理 → 右键「分享」）。
 *
 * 后端实测（2026-12-06）：`POST /files/share/create` 收 `file_ids` + 可选 `password` / `download_limit`，
 * 返回 `share_id` 与站点前台的分享页链接。有效期字段试了 number / ISO 字符串都没被接受，所以这里不做。
 *
 * 为什么建完就把链接摊在弹窗里：`GET /files/share/my` 的列表里只有数字 id 与 file_ids，
 * **拿不到分享 token**，事后无法重建链接 —— 链接只在创建这一刻能拿到，必须当场复制。
 */
export function ShareDialog({
    files,
    onClose,
}: {
    files: { id: string; name: string }[];
    onClose: () => void;
}) {
    const [password, setPassword] = useState("");
    const [limit, setLimit] = useState("");
    const [busy, setBusy] = useState(false);
    const [result, setResult] = useState<ShareCreateResult | null>(null);
    const [copied, setCopied] = useState(false);

    const submit = async () => {
        if (files.length === 0 || busy) return;
        setBusy(true);
        try {
            const parsedLimit = Number.parseInt(limit, 10);
            const data = await createShareApi(
                files.map((file) => file.id),
                {
                    password: password.trim() || undefined,
                    downloadLimit: Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : undefined,
                }
            );
            setResult(data);
            toast.success("分享链接已创建", { description: data.link });
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "创建分享失败");
        } finally {
            setBusy(false);
        }
    };

    const copy = async () => {
        if (!result) return;
        try {
            await navigator.clipboard.writeText(result.link);
            setCopied(true);
            toast.success("分享链接已复制");
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            toast.error("复制失败，请手动选中链接");
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={onClose}>
            <div className="w-full max-w-md soft-surface p-5 shadow-xl" onMouseDown={(e) => e.stopPropagation()}>
                <h3 className="mb-1 flex items-center gap-2 text-base font-semibold">
                    <Share2 className="size-4" aria-hidden />
                    分享文件
                </h3>
                <p className="mb-4 truncate text-xs text-muted-foreground">
                    {files.length === 1 ? files[0].name : `共 ${files.length} 个文件`}
                </p>

                {result ? (
                    <>
                        <label className="mb-1 block text-xs text-muted-foreground">分享链接</label>
                        <div className="flex gap-2">
                            <Input readOnly value={result.link} onFocus={(e) => e.currentTarget.select()} />
                            <Button size="sm" variant="outline" onClick={() => void copy()}>
                                {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                                {copied ? "已复制" : "复制"}
                            </Button>
                        </div>
                        <dl className="mt-3 space-y-1 text-xs text-muted-foreground">
                            {result.password ? <div>访问密码：{result.password}</div> : <div>无需密码，拿到链接即可下载</div>}
                            {result.download_limit ? <div>下载次数上限：{result.download_limit}</div> : null}
                            <div>链接只在创建时返回，关闭后无法再查看</div>
                        </dl>
                        <div className="mt-4 flex justify-end">
                            <Button size="sm" onClick={onClose}>
                                完成
                            </Button>
                        </div>
                    </>
                ) : (
                    <>
                        <div className="space-y-3">
                            <div>
                                <label className="mb-1 block text-xs text-muted-foreground">访问密码（可选）</label>
                                <Input
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="留空则任何人拿到链接都能下载"
                                />
                            </div>
                            <div>
                                <label className="mb-1 block text-xs text-muted-foreground">下载次数上限（可选）</label>
                                <Input
                                    value={limit}
                                    inputMode="numeric"
                                    onChange={(e) => setLimit(e.target.value.replace(/\D/g, ""))}
                                    placeholder="留空表示不限次数"
                                />
                            </div>
                        </div>
                        <div className="mt-4 flex justify-end gap-2">
                            <Button variant="outline" size="sm" onClick={onClose} disabled={busy}>
                                取消
                            </Button>
                            <Button size="sm" onClick={() => void submit()} disabled={busy}>
                                {busy ? <Loader2 className="size-3.5 animate-spin" /> : null}
                                创建分享
                            </Button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
