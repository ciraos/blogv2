import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";

import { NumberedPagination } from "@/components/(blog)/numbered-pagination";
import { PageMasthead } from "@/components/(blog)/page-masthead";
import { PageWithSidebar } from "@/components/(blog)/page-with-sidebar";
import { highlightText } from "@/components/(blog)/search-highlight";

import { ApiError, searchArticlesApi, type SearchHit } from "@/lib/api";
import { generateBlogMetadata } from "@/lib/seo";
import { resolveAssetUrl } from "@/lib/utils";
import { EmptyState } from "@/components/(blog)/empty-state";
import { Search as SearchIcon, SearchX, TriangleAlert } from "lucide-react";

export async function generateMetadata(): Promise<Metadata> {
    return generateBlogMetadata("搜索");
}

const PAGE_SIZE = 10;

interface SearchSearchParams {
    q?: string;
    page?: string;
}

function formatDate(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit" });
}

/** 单个搜索结果项（文章/文档/相册等）；标题与摘要里的关键词做高亮 */
function SearchResultItem({ hit, query }: { hit: SearchHit; query: string }) {
    const isPost = hit.type === "post" || (!hit.type && !hit.is_doc);
    const href = isPost ? `/posts/${hit.id}` : hit.url || `/posts/${hit.id}`;
    const cover = resolveAssetUrl(hit.cover_url);

    return (
        <Link
            href={href}
            className="group flex flex-col gap-2 border-b border-border/60 py-5 transition-colors hover:shadow-md sm:flex-row sm:items-start"
        >
            {cover && (
                <div className="relative h-24 w-full shrink-0 overflow-hidden rounded-md sm:w-36">
                    {/* 缩略图走 next/image（封面来自本站后端，是已知图源） */}
                    <Image
                        src={cover}
                        alt={hit.title}
                        fill
                        sizes="(max-width: 640px) 100vw, 144px"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                </div>
            )}
            <div className="min-w-0 flex-1">
                <h2 className="editorial-serif line-clamp-2 text-base font-semibold leading-snug transition-colors group-hover:text-primary">
                    {highlightText(hit.title, query)}
                </h2>
                {hit.snippet && (
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                        {highlightText(hit.snippet, query)}
                    </p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                    {hit.author && <span>{hit.author}</span>}
                    {hit.category && <span>{hit.category}</span>}
                    {hit.publish_date && <span>{formatDate(hit.publish_date)}</span>}
                    {hit.view_count > 0 && <span>阅读 {hit.view_count}</span>}
                    {hit.reading_time > 0 && <span>{hit.reading_time} 分钟</span>}
                </div>
                {hit.tags.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                        {hit.tags.map((tag) => (
                            <span key={tag} className="rounded bg-muted px-1.5 py-px text-[11px] text-muted-foreground">
                                #{tag}
                            </span>
                        ))}
                    </div>
                )}
            </div>
        </Link>
    );
}

export default async function Search({ searchParams }: { searchParams: Promise<SearchSearchParams> }) {
    const sp = await searchParams;
    const q = (sp.q ?? "").trim();
    const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);

    // 无关键词：展示搜索提示
    if (!q) {
        return (
            <PageWithSidebar>
                <div className="w-full space-y-6">
                    <PageMasthead
                        eyebrow="检索"
                        title="搜索"
                        description="可以搜文章标题、正文、页面内容。"
                    />
                    <EmptyState
                        icon={SearchIcon}
                        title="输入关键词开始搜索"
                        description="可以搜文章标题、正文、页面内容。"
                    />
                </div>
            </PageWithSidebar>
        );
    }

    // 执行搜索
    let data: Awaited<ReturnType<typeof searchArticlesApi>>;
    let errorMessage: string | null = null;
    try {
        data = await searchArticlesApi({ q, page, size: PAGE_SIZE });
    } catch (err) {
        errorMessage = err instanceof ApiError ? err.message : "网络请求失败";
        data = { pagination: { total: 0, page, size: PAGE_SIZE, totalPages: 1 }, hits: [] };
    }

    const { hits, pagination } = data;
    const total = pagination?.total ?? 0;
    const totalPages = Math.max(1, pagination?.totalPages ?? 1);

    return (
        <PageWithSidebar>
            <div className="w-full space-y-6">
                <PageMasthead
                    eyebrow="检索"
                    title="搜索"
                    description={`关键词「${q}」的搜索结果。`}
                    meta={`共 ${total} 条`}
                />

                {errorMessage ? (
                    <EmptyState
                        icon={TriangleAlert}
                        title="搜索失败"
                        description={errorMessage}
                    />
                ) : hits.length === 0 ? (
                    <EmptyState
                        icon={SearchX}
                        title={`没有找到与「${q}」相关的内容`}
                        description="换个关键词试试，或者只保留其中一两个词。"
                    />
                ) : (
                    <>
                        <div className="space-y-3">
                            {hits.map((hit) => (
                                <SearchResultItem key={hit.id} hit={hit} query={q} />
                            ))}
                        </div>
                        <NumberedPagination
                            page={page}
                            totalPages={totalPages}
                            makePageHref={(p) => `/search?q=${encodeURIComponent(q)}&page=${p}`}
                        />
                    </>
                )}
            </div>
        </PageWithSidebar>
    );
}
