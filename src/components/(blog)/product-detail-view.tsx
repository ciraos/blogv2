"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, ShoppingBag } from "lucide-react";

import { OrderRecoverButton } from "@/components/(blog)/order-recover-dialog";
import { PaymentCheckoutDialog } from "@/components/(blog)/payment-checkout-dialog";
import { SafeImage } from "@/components/ui/safe-image";
import { getMyOrdersApi } from "@/lib/api-shop";
import { formatPriceCents } from "@/lib/payment-ui";
import { resolveAssetUrl } from "@/lib/utils";
import type { AdminProduct, AdminProductVariant } from "@/lib/api-orders-products";

function variantAvailable(variant: AdminProductVariant): boolean {
    if (variant.status !== 1) return false;
    if (variant.delivery_method === "STOCK_ITEM") return (variant.stock_count ?? 0) > 0;
    return true;
}

/**
 * 商品详情（客户端交互层）：型号选择 + 立即购买 + 订单找回 + 已购买提示。
 * 数据由服务端页面直连远端 /pro/products/{id} 取得并逐字段归一化后传入。
 */
export function ProductDetailView({
    product,
    loggedIn = false,
    initialEmail = "",
}: {
    product: AdminProduct;
    loggedIn?: boolean;
    initialEmail?: string;
}) {
    const variants = product.variants ?? [];
    const [variant, setVariant] = useState<AdminProductVariant | null>(() => {
        return variants.find(variantAvailable) ?? variants[0] ?? null;
    });
    const [checkout, setCheckout] = useState(false);
    const [purchased, setPurchased] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
    const profileEmail = initialEmail;

    useEffect(() => {
        if (!loggedIn) return;
        let cancelled = false;
        getMyOrdersApi({ page: 1, page_size: 20, product_id: String(product.id) })
            .then((data) => {
                if (!cancelled) setPurchased(data.orders.length > 0);
            })
            .catch(() => {
                // 未登录 / 接口异常：不显示「已购买」提示
            });
        return () => {
            cancelled = true;
        };
    }, [product.id, refreshKey, loggedIn]);

    const prices = variants.map((item) => item.price);
    const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
    const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;
    const priceText =
        prices.length === 0
            ? "暂无型号"
            : minPrice === maxPrice
              ? formatPriceCents(minPrice)
              : `${formatPriceCents(minPrice)} - ${formatPriceCents(maxPrice)}`;
    const canBuy = !!variant && variantAvailable(variant);
    const cover = resolveAssetUrl(product.cover_url);

    return (
        <div className="w-full">
            <Link
                href="/products"
                className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-primary"
            >
                <ArrowLeft className="size-4" aria-hidden />
                返回商品列表
            </Link>

            <div className="flex flex-col gap-8 md:flex-row">
                {/* 封面 */}
                <div className="w-full shrink-0 md:w-[380px]">
                    <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-border/60 bg-muted/30">
                        {cover ? (
                            <SafeImage
                                src={cover}
                                alt={product.title}
                                context="商品封面"
                                className="size-full object-cover"
                            />
                        ) : (
                            <div className="flex size-full items-center justify-center text-muted-foreground">
                                <ShoppingBag className="size-16 opacity-20" aria-hidden />
                            </div>
                        )}
                    </div>
                </div>

                {/* 信息与操作 */}
                <div className="flex min-w-0 flex-1 flex-col">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground">
                            <ShoppingBag className="size-3" aria-hidden />
                            商品
                        </span>
                        {typeof product.total_sales === "number" && product.total_sales > 0 && (
                            <span className="inline-flex items-center rounded-full border border-border/60 px-3 py-1 text-xs text-muted-foreground">
                                已售 {product.total_sales}
                            </span>
                        )}
                    </div>

                    <h1 className="editorial-serif text-3xl leading-tight font-bold tracking-tight sm:text-4xl">
                        {product.title}
                    </h1>
                    {product.description && (
                        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{product.description}</p>
                    )}
                    <div className="mt-5 font-mono text-2xl font-semibold tabular-nums text-primary">{priceText}</div>

                    {variants.length > 0 && (
                        <div className="mt-6">
                            <div className="mb-2.5 text-xs font-medium text-muted-foreground">选择型号</div>
                            <div className="flex flex-wrap gap-3">
                                {variants.map((item) => {
                                    const available = variantAvailable(item);
                                    const selected = variant?.id === item.id;
                                    return (
                                        <button
                                            key={String(item.id)}
                                            type="button"
                                            disabled={!available}
                                            onClick={() => setVariant(item)}
                                            className={`relative flex min-w-28 flex-col items-start rounded-lg border px-4 py-3 text-left transition-colors ${
                                                selected
                                                    ? "border-primary bg-primary/5"
                                                    : "border-border/70 bg-background hover:border-primary/50"
                                            } ${available ? "cursor-pointer" : "cursor-not-allowed opacity-50"}`}
                                        >
                                            {selected && (
                                                <span className="absolute -top-px -right-px flex size-5 items-center justify-center rounded-bl-lg rounded-tr-lg bg-primary text-primary-foreground">
                                                    <Check className="size-3" aria-hidden />
                                                </span>
                                            )}
                                            <span className="text-sm font-medium">{item.name}</span>
                                            <span className="mt-1 font-mono text-base font-semibold tabular-nums text-primary">
                                                {formatPriceCents(item.price)}
                                            </span>
                                            {!available && (
                                                <span className="mt-1 text-[11px] text-destructive">暂无库存</span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {purchased && (
                        <div className="mt-5 rounded-lg border border-primary/25 bg-primary/5 px-4 py-3 text-sm">
                            已购买此商品，可凭交易号与邮箱在「订单找回」中查看发货内容。
                        </div>
                    )}

                    <div className="mt-6 flex flex-wrap items-center gap-3">
                        <button
                            type="button"
                            disabled={!canBuy}
                            onClick={() => setCheckout(true)}
                            className="inline-flex h-11 min-w-44 items-center justify-center gap-2 bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            <ShoppingBag className="size-4" aria-hidden />
                            {variant ? `立即购买 ${formatPriceCents(variant.price)}` : "请选择型号"}
                        </button>
                        <OrderRecoverButton defaultEmail={profileEmail} className="h-11 px-4" />
                    </div>
                </div>
            </div>

            {product.description_html && (
                <section className="mt-10">
                    <h2 className="mb-4 text-lg font-semibold">商品详情</h2>
                    <div
                        className="soft-surface p-6 text-sm leading-relaxed break-words [&_a]:text-primary [&_a]:underline [&_h1]:mt-4 [&_h1]:mb-2 [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_img]:my-3 [&_img]:max-w-full [&_img]:rounded-lg [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-3 [&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:border [&_pre]:border-border/60 [&_pre]:p-3 [&_table]:my-3 [&_table]:w-full [&_td]:border [&_td]:border-border/60 [&_td]:p-2 [&_th]:border [&_th]:border-border/60 [&_th]:p-2 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-5"
                        dangerouslySetInnerHTML={{ __html: product.description_html }}
                    />
                </section>
            )}

            {checkout && variant && (
                <PaymentCheckoutDialog
                    open
                    onOpenChange={(open) => {
                        if (!open) setCheckout(false);
                    }}
                    kind="product"
                    targetId={variant.id}
                    item={{
                        name: product.title,
                        subtitle: variant.name,
                        price: variant.price,
                        imageUrl: cover,
                    }}
                    title="购买商品"
                    requireEmail
                    initialEmail={profileEmail}
                    successMessage="商品购买成功，可凭交易号与邮箱在「订单找回」中查看发货内容。"
                    onSuccess={() => {
                        setPurchased(true);
                        setRefreshKey((value) => value + 1);
                    }}
                />
            )}
        </div>
    );
}
