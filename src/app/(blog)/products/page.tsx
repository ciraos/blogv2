import type { Metadata } from "next";
import Link from "next/link";
import { PackageOpen } from "lucide-react";

import { EmptyState } from "@/components/(blog)/empty-state";
import { OrderRecoverButton } from "@/components/(blog)/order-recover-dialog";
import { SafeImage } from "@/components/ui/safe-image";
import { getPublicProductsApi } from "@/lib/api-shop";
import { generateBlogMetadata } from "@/lib/seo";
import { resolveAssetUrl } from "@/lib/utils";

// 商品是 PRO 模块的公开接口，实时数据，不做构建期静态化
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
    return generateBlogMetadata("商品");
}

/** 分 → 元（后端价格字段单位是分，官方前端也是除 100 显示） */
function formatPrice(cents: number): string {
    if (!Number.isFinite(cents)) return "—";
    return `¥${(cents / 100).toFixed(2)}`;
}

export default async function ProductsPage() {
    let list: Awaited<ReturnType<typeof getPublicProductsApi>>["list"] = [];
    let total = 0;
    try {
        const data = await getPublicProductsApi({ page: 1, pageSize: 24 });
        list = data?.list ?? [];
        total = data?.total ?? 0;
    } catch {
        // 后端没开商城 / 接口异常：按空态渲染，不把页面打成 500
    }

    return (
        <div className="w-full">
            {/* 刊头 */}
            <section className="mb-10">
                <div className="flex items-baseline justify-between gap-4 border-b border-border/70 pb-2 font-mono text-[11px] tabular-nums text-muted-foreground">
                    <span>小卖部</span>
                    <span>共 {total} 件</span>
                </div>
                <h1 className="editorial-serif mt-6 text-5xl leading-[1.04] font-bold tracking-tight sm:text-6xl">商品</h1>
                <p className="editorial-serif mt-4 max-w-lg text-[15px] leading-relaxed text-muted-foreground">
                    这里放一些自己做的小东西。下单、支付与发货都在后台配置好之后才会放出。
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                    <OrderRecoverButton />
                    <span className="text-xs text-muted-foreground">已购买过的商品可凭交易号与邮箱找回</span>
                </div>
                <div className="mt-8 border-t-2 border-foreground/85" />
                <div className="mt-1 border-t border-border/70" />
            </section>

            {list.length === 0 ? (
                <EmptyState icon={PackageOpen} title="暂无商品" description="后台还没有上架商品，或商城功能未开启。" />
            ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {list.map((product) => (
                        <Link
                            key={product.id}
                            href={`/products/${product.id}`}
                            className="soft-surface group block overflow-hidden transition-colors hover:border-primary/50"
                        >
                            <div className="relative aspect-[4/3] w-full bg-muted">
                                <SafeImage
                                    src={resolveAssetUrl(product.cover_url)}
                                    alt={product.title}
                                    context="商品封面"
                                    loading="lazy"
                                    className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                                />
                            </div>
                            <div className="p-4">
                                <h2 className="line-clamp-2 text-sm font-semibold transition-colors group-hover:text-primary">
                                    {product.title}
                                </h2>
                                {product.description && (
                                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                                        {product.description}
                                    </p>
                                )}
                                <div className="mt-2 flex items-baseline justify-between gap-2">
                                    <span className="font-mono text-sm tabular-nums text-primary">
                                        {product.min_price === product.max_price
                                            ? formatPrice(product.min_price)
                                            : `${formatPrice(product.min_price)} 起`}
                                    </span>
                                    <span className="text-[11px] text-muted-foreground">
                                        已售 {product.total_sales ?? 0}
                                        {product.variant_count > 1 ? ` · ${product.variant_count} 种规格` : ""}
                                    </span>
                                </div>
                            </div>
                        </Link>
                    ))}
                </div>
            )}
        </div>
    );
}
