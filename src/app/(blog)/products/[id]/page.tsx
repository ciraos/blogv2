import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";

import { ProductDetailView } from "@/components/(blog)/product-detail-view";
import { getUserInfoApi } from "@/lib/api";
import { getPublicProductDetailApi } from "@/lib/api-shop";
import { normalizeProduct } from "@/lib/api-orders-products";
import { generateBlogMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

interface ProductDetailPageProps {
    params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: ProductDetailPageProps): Promise<Metadata> {
    try {
        const { id } = await params;
        const product = normalizeProduct(await getPublicProductDetailApi(id));
        if (!product) return generateBlogMetadata("商品");
        return {
            ...(await generateBlogMetadata(product.title)),
            description: product.description || undefined,
        };
    } catch {
        return generateBlogMetadata("商品");
    }
}

export default async function ProductDetailPage({ params }: ProductDetailPageProps) {
    const { id } = await params;
    let product: ReturnType<typeof normalizeProduct> = null;
    try {
        product = normalizeProduct(await getPublicProductDetailApi(id));
    } catch {
        product = null;
    }
    if (!product) notFound();

    // 已登录时把邮箱传给客户端（预填下单邮箱）；游客端不发会 401 的用户接口请求
    const token = (await cookies()).get("token")?.value;
    let loggedIn = false;
    let email = "";
    if (token) {
        try {
            const info = await getUserInfoApi(token);
            loggedIn = true;
            email = info.email || "";
        } catch {
            loggedIn = false;
        }
    }

    return (
        <div className="mx-auto w-full max-w-5xl">
            <ProductDetailView product={product} loggedIn={loggedIn} initialEmail={email} />
        </div>
    );
}
