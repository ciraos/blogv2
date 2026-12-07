import { request } from "@/lib/api";
import type { ProductListData } from "@/types/products";
import type { MembershipPlan } from "@/lib/api-membership";

/**
 * 前台商城 / 会员接口（PRO 模块，公开读）。
 *
 * 远端：
 *  - `GET /pro/products`（200，返回 `{ list, total, page, page_size }`，字段与后台 ProductListItem 同构）
 *  - `GET /pro/membership/plans`（200，返回 `{ list }`，字段与后台 MembershipPlan 同构）
 *  - `GET /pro/orders`、`GET /pro/membership/my`（需登录，返回到用户中心）
 *
 * 前台都经本应用的同源代理（/api/public/*、/api/user/*），不直连后端。
 */

/** 商品列表（公开，只含已上架商品由后端决定） */
export async function getPublicProductsApi(params: { page?: number; pageSize?: number } = {}): Promise<ProductListData> {
    const qs = new URLSearchParams();
    if (params.page) qs.set("page", String(params.page));
    if (params.pageSize) qs.set("page_size", String(params.pageSize));
    const query = qs.toString();
    return request<ProductListData>(`/api/public/products${query ? `?${query}` : ""}`, { method: "GET" });
}

/** 会员套餐列表（公开）。`status` 里 1=启用，前台只展示启用的那些 */
export async function getMembershipPlansApi(): Promise<MembershipPlan[]> {
    const data = await request<{ list?: MembershipPlan[] }>("/api/public/membership/plans", { method: "GET" });
    return data?.list ?? [];
}

/** 我的订单（需登录）。字段沿用后台 AdminOrder 的公开部分，这里只取页面要用的几项 */
export interface MyOrderItem {
    id: number;
    order_no?: string;
    product_title?: string;
    variant_name?: string;
    amount?: number;
    status?: number;
    created_at?: string;
    [key: string]: unknown;
}

export async function getMyOrdersApi(params: { page?: number; pageSize?: number } = {}): Promise<{
    orders: MyOrderItem[];
    total: number;
    page: number;
    size: number;
}> {
    const qs = new URLSearchParams();
    if (params.page) qs.set("page", String(params.page));
    if (params.pageSize) qs.set("page_size", String(params.pageSize));
    const query = qs.toString();
    return request(`/api/user/orders${query ? `?${query}` : ""}`, { method: "GET" });
}

/** 我的会员信息（需登录）：is_member / expire_time 等 */
export interface MyMembership {
    is_member?: boolean;
    plan_name?: string;
    start_time?: string;
    expire_time?: string;
    is_expired?: boolean;
    [key: string]: unknown;
}

export async function getMyMembershipApi(): Promise<MyMembership | null> {
    try {
        return await request<MyMembership>("/api/user/membership", { method: "GET" });
    } catch {
        // 未登录 / 无会员记录都当作「没有会员信息」，页面按未登录处理
        return null;
    }
}
