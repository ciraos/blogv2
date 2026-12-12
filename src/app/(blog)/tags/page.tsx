import type { Metadata } from "next";
import Link from "next/link";

import { PagedArticleList } from "@/components/(blog)/paged-article-list";
import { PageMasthead } from "@/components/(blog)/page-masthead";
import { PageWithSidebar } from "@/components/(blog)/page-with-sidebar";

import { getPublicArticlesApi } from "@/lib/api";
import { getAllPublicArticlesCached } from "@/lib/public-content-cache";
import { collectTags } from "@/lib/articles";
import { generateBlogMetadata } from "@/lib/seo";
import { getSiteConfigs } from "@/lib/site-config";
import { EmptyState } from "@/components/(blog)/empty-state";
import { Tags as TagsIcon } from "lucide-react";

export async function generateMetadata(): Promise<Metadata> {
    return generateBlogMetadata("标签");
}

const PAGE_SIZE_FALLBACK = 10;

interface TagsSearchParams {
    name?: string | string[];
    page?: string;
}

export default async function Tags({ searchParams }: { searchParams: Promise<TagsSearchParams> }) {
    const sp = await searchParams;
    const name = typeof sp.name === "string" ? sp.name.trim() : "";
    const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);

    // ===== 某标签下的文章列表 =====
    if (name) {
        // 每页条数跟 post.default.page_size 走（与首页/文章列表页一致）
        const configuredPageSize = (await getSiteConfigs())?.post?.default?.page_size;
        const pageSize = typeof configuredPageSize === "number" && configuredPageSize > 0 ? configuredPageSize : PAGE_SIZE_FALLBACK;
        const { list, total } = await getPublicArticlesApi({ page, pageSize, tag: name });
        return (
            <PageWithSidebar>
                <div className="w-full space-y-4">
                    <PageMasthead
                        eyebrow="标签"
                        title={`# ${name}`}
                        description={`带「${name}」标签的全部文章。`}
                        meta={`共 ${total} 篇`}
                        actions={
                            <Link href="/tags" className="text-sm text-muted-foreground hover:underline">
                                ← 全部标签
                            </Link>
                        }
                    />
                    <PagedArticleList
                        articles={list}
                        total={total}
                        page={page}
                        pageSize={pageSize}
                        makePageHref={(p) => `/tags?name=${encodeURIComponent(name)}&page=${p}`}
                        emptyText="该标签暂无文章"
                    />
                </div>
            </PageWithSidebar>
        );
    }

    // ===== 全部标签（含文章数） =====
    const articles = await getAllPublicArticlesCached();
    const tags = collectTags(articles);

    return (
        <div className="w-full space-y-6">
            <PageMasthead
                eyebrow="标签"
                title="全部标签"
                description="按标签汇总的文章入口，点标签名看该标签下的全部文章。"
                meta={`${tags.length} 个标签`}
            />
            {tags.length === 0 ? (
                <EmptyState icon={TagsIcon} title="暂无标签" description="给文章打上标签后，这里会自动汇总。" />
            ) : (
                <div className="flex flex-wrap gap-x-5 gap-y-2">
                    {tags.map((tag) => (
                        <Link
                            key={tag.id}
                            href={`/tags?name=${encodeURIComponent(tag.name)}`}
                            className="group inline-flex items-baseline gap-1.5 border-b border-transparent pb-0.5 transition-colors hover:border-primary"
                        >
                            <span className="editorial-serif text-[15px] group-hover:text-primary">#{tag.name}</span>
                            <span className="ml-1.5 text-xs text-muted-foreground">{tag.count}</span>
                        </Link>
                    ))}
                </div>
            )}
        </div>
    );
}
