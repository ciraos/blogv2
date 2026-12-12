import type { Metadata } from "next";
import Link from "next/link";

import { PagedArticleList } from "@/components/(blog)/paged-article-list";
import { PageMasthead } from "@/components/(blog)/page-masthead";
import { PageWithSidebar } from "@/components/(blog)/page-with-sidebar";

import { getPublicArticlesApi } from "@/lib/api";
import { getAllPublicArticlesCached } from "@/lib/public-content-cache";
import { collectCategories } from "@/lib/articles";
import { generateBlogMetadata } from "@/lib/seo";
import { getSiteConfigs } from "@/lib/site-config";
import { EmptyState } from "@/components/(blog)/empty-state";
import { FolderOpen } from "lucide-react";

export async function generateMetadata(): Promise<Metadata> {
    return generateBlogMetadata("分类");
}

const PAGE_SIZE_FALLBACK = 10;

interface CategoriesSearchParams {
    name?: string | string[];
    page?: string;
}

export default async function Categories({ searchParams }: { searchParams: Promise<CategoriesSearchParams> }) {
    const sp = await searchParams;
    const name = typeof sp.name === "string" ? sp.name.trim() : "";
    const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);

    // ===== 某分类下的文章列表 =====
    if (name) {
        // 每页条数跟 post.default.page_size 走（与首页/文章列表页一致）
        const configuredPageSize = (await getSiteConfigs())?.post?.default?.page_size;
        const pageSize = typeof configuredPageSize === "number" && configuredPageSize > 0 ? configuredPageSize : PAGE_SIZE_FALLBACK;
        const { list, total } = await getPublicArticlesApi({ page, pageSize, category: name });
        return (
            <PageWithSidebar>
                <div className="w-full space-y-4">
                    <PageMasthead
                        eyebrow="分类"
                        title={name}
                        description={`「${name}」分类下的全部文章。`}
                        meta={`共 ${total} 篇`}
                        actions={
                            <Link href="/categories" className="text-sm text-muted-foreground hover:underline">
                                ← 全部分类
                            </Link>
                        }
                    />
                    <PagedArticleList
                        articles={list}
                        total={total}
                        page={page}
                        pageSize={pageSize}
                        makePageHref={(p) => `/categories?name=${encodeURIComponent(name)}&page=${p}`}
                        emptyText="该分类暂无文章"
                    />
                </div>
            </PageWithSidebar>
        );
    }

    // ===== 全部分类（含文章数） =====
    const articles = await getAllPublicArticlesCached();
    const categories = collectCategories(articles);

    return (
        <div className="w-full space-y-6">
            <PageMasthead
                eyebrow="分类"
                title="全部分类"
                description="按分类汇总的文章入口，点分类名看该分类下的全部文章。"
                meta={`${categories.length} 个分类`}
            />
            {categories.length === 0 ? (
                <EmptyState icon={FolderOpen} title="暂无分类" description="给文章设置分类后，这里会自动汇总。" />
            ) : (
                <div className="flex flex-wrap gap-x-6 gap-y-2">
                    {categories.map((category) => (
                        <Link
                            key={category.id}
                            href={`/categories?name=${encodeURIComponent(category.name)}`}
                            className="group inline-flex items-baseline gap-2 border-b border-transparent pb-0.5 transition-colors hover:border-primary"
                        >
                            <span className="editorial-serif text-[15px] font-medium group-hover:text-primary">{category.name}</span>
                            <span className="ml-2 text-xs text-muted-foreground">{category.count} 篇</span>
                        </Link>
                    ))}
                </div>
            )}
        </div>
    );
}
