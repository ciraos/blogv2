import { request, unwrapList } from "@/lib/api";
import type { ProductListData } from "@/types/products";
import type { MembershipPlan, Ticket, TicketDetail, TicketMessage } from "@/lib/api-membership";

/**
 * 前台商城 / 会员 / 工单接口（远端 PRO 模块）。
 *
 * 路径证据来自线上官方前端（blog.ciraos.top JS chunk）与只读探活：
 *  - GET  /pro/products、/pro/products/{id}               公开商品列表 / 详情
 *  - GET  /pro/membership/plans                            公开会员套餐
 *  - GET  /pro/membership/my                               我的会员（需登录）
 *  - GET  /pro/payment/status                              前台可用支付方式（公开）
 *  - POST /pro/payment/membership/order                    创建会员订单（需登录）
 *  - POST /pro/payment/product/order                       创建商品订单（登录可选，带 user_email）
 *  - GET  /pro/payment/order/{order_no}                    查询支付状态（公开）
 *  - POST /pro/payment/product/recover                     凭交易号 + 邮箱找回订单（公开）
 *  - GET  /pro/orders                                      我的订单（需登录）
 *  - GET  /pro/support/tickets/my                          我的工单列表（需登录）
 *  - GET  /pro/support/tickets/{id}                        工单详情（需登录）
 *  - POST /pro/support/tickets/{id}/reply                  用户回复工单（需登录）
 *
 * 页面（Server Component）直连远端；浏览器端一律经本站同源代理 /api/*。
 */

// ===================== 服务端直连（页面用） =====================

/** 商品列表（公开，只含已上架商品由后端决定） */
export async function getPublicProductsApi(params: { page?: number; pageSize?: number } = {}): Promise<ProductListData> {
    const qs = new URLSearchParams();
    if (params.page) qs.set("page", String(params.page));
    if (params.pageSize) qs.set("page_size", String(params.pageSize));
    const query = qs.toString();
    return request<ProductListData>(`/pro/products${query ? `?${query}` : ""}`, { method: "GET" });
}

/** 商品详情（公开；字段包含 variants / description_html 等） */
export async function getPublicProductDetailApi(id: string): Promise<unknown> {
    return request<unknown>(`/pro/products/${encodeURIComponent(id)}`, { method: "GET" });
}

/** 会员套餐列表（公开）。`status` 里 1=启用，前台只展示启用的那些 */
export async function getMembershipPlansApi(): Promise<MembershipPlan[]> {
    const data = await request<{ list?: MembershipPlan[] }>("/pro/membership/plans", { method: "GET" });
    return data?.list ?? [];
}

// ===================== 支付 =====================

/** 前台可用支付方式状态（GET /pro/payment/status；公开） */
export interface PaymentStatusData {
    alipay_enabled?: boolean;
    wechat_enabled?: boolean;
    available_providers?: string[] | null;
    payment_methods?: Record<string, unknown>;
}

export function getPaymentStatusApi(): Promise<PaymentStatusData> {
    return request<PaymentStatusData>("/api/public/payment/status", { method: "GET" });
}

/** 创建订单的返回（会员 / 商品共用） */
export interface PaymentOrderResult {
    order_no: string;
    trade_no?: string;
    amount?: number;
    expire_time?: string;
    payment_status?: string;
    payment_result?: {
        qr_code?: string;
        payment_url?: string;
    };
    [key: string]: unknown;
}

export interface PaymentOrderStatus {
    order_no?: string;
    trade_no?: string;
    payment_status?: string;
    /** 支付成功后的发货内容（卡密 / 固定回复，部分接口返回） */
    delivery_content?: string;
    [key: string]: unknown;
}

/** POST 创建会员订单（需登录；user_email 取当前登录用户邮箱） */
export function createMembershipOrderApi(payload: {
    plan_id: string;
    payment_provider: string;
    user_email: string;
}): Promise<PaymentOrderResult> {
    return request<PaymentOrderResult>("/api/user/membership/order", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

/** POST 创建商品订单（登录可选；user_email 用于游客找回订单） */
export function createProductOrderApi(payload: {
    variant_id: string | number;
    payment_provider: string;
    user_email: string;
}): Promise<PaymentOrderResult> {
    return request<PaymentOrderResult>("/api/public/product/order", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

/** GET 查询支付订单状态（公开） */
export function getPaymentOrderStatusApi(orderNo: string): Promise<PaymentOrderStatus> {
    return request<PaymentOrderStatus>(`/api/public/payment/order/${encodeURIComponent(orderNo)}`, {
        method: "GET",
    });
}

export interface RecoverOrderResult {
    order_no?: string;
    trade_no?: string;
    product_title?: string;
    variant_name?: string;
    amount?: number;
    payment_status?: string;
    created_at?: string;
    paid_at?: string;
    delivery_content?: string;
    [key: string]: unknown;
}

/** POST 凭第三方交易号 + 邮箱找回订单 / 发货内容（公开） */
export function recoverProductOrderApi(payload: { trade_no: string; email: string }): Promise<RecoverOrderResult> {
    return request<RecoverOrderResult>("/api/public/product/recover", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

// ===================== 我的会员 / 我的订单 =====================

/** 我的会员信息（需登录）：is_member / expire_time 等 */
export interface MyMembership {
    is_member?: boolean;
    /** 线上实际返回的字段是 is_active（没有 is_member），两个都兼容 */
    is_active?: boolean;
    plan_name?: string;
    level_name?: string;
    level_badge?: string;
    level_rank?: number;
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

/** 服务端直连读取我的会员（页面有 token 时预先取好，避免游客态多余的 401 请求） */
export async function getMyMembershipServerApi(token: string): Promise<MyMembership | null> {
    try {
        return await request<MyMembership>("/pro/membership/my", { method: "GET" }, token);
    } catch {
        return null;
    }
}

/** 我的资料（GET /api/user/profile → 远端 /user/info；客户端用来取登录态与邮箱） */
export interface MyProfile {
    id?: string;
    username?: string;
    nickname?: string;
    email?: string;
    [key: string]: unknown;
}

export function getMyProfileApi(): Promise<MyProfile> {
    return request<MyProfile>("/api/user/profile", { method: "GET" });
}

/** 我的订单（需登录）。字段沿用后台 AdminOrder 的公开部分，这里只取页面要用的几项 */
export interface MyOrderItem {
    id: number;
    order_no?: string;
    trade_no?: string;
    product_title?: string;
    variant_name?: string;
    amount?: number;
    payment_status?: string;
    payment_provider?: string;
    created_at?: string;
    paid_at?: string;
    delivery_content?: string;
    [key: string]: unknown;
}

export interface MyOrderListResult {
    orders: MyOrderItem[];
    page?: number;
    size?: number;
    total?: number;
}

/** GET /api/user/orders 我的订单列表（支持 product_id 过滤） */
export async function getMyOrdersApi(
    params: { page?: number; page_size?: number; product_id?: string | number } = {}
): Promise<MyOrderListResult> {
    const qs = new URLSearchParams();
    if (params.page) qs.set("page", String(params.page));
    if (params.page_size) qs.set("page_size", String(params.page_size));
    if (params.product_id !== undefined) qs.set("product_id", String(params.product_id));
    const query = qs.toString();
    const raw = await request<unknown>(`/api/user/orders${query ? `?${query}` : ""}`, { method: "GET" });
    if (raw && typeof raw === "object" && Array.isArray((raw as Record<string, unknown>).orders)) {
        const record = raw as Record<string, unknown>;
        return {
            orders: record.orders as MyOrderItem[],
            page: typeof record.page === "number" ? record.page : undefined,
            size: typeof record.size === "number" ? record.size : undefined,
            total: typeof record.total === "number" ? record.total : undefined,
        };
    }
    const { list, total } = unwrapList<MyOrderItem>(raw);
    return { orders: list, total };
}

// ===================== 我的工单（用户侧） =====================

/** GET /api/user/support-tickets 我的工单列表（远端 /pro/support/tickets/my） */
export async function getMySupportTicketsApi(
    params: { page?: number; page_size?: number } = {}
): Promise<{ list: Ticket[]; total: number }> {
    const qs = new URLSearchParams();
    if (params.page) qs.set("page", String(params.page));
    if (params.page_size) qs.set("page_size", String(params.page_size));
    const query = qs.toString();
    const raw = await request<unknown>(`/api/user/support-tickets${query ? `?${query}` : ""}`, { method: "GET" });
    return unwrapList<Ticket>(raw);
}

/** GET /api/user/support-tickets/{id} 工单详情（含 messages） */
export function getUserTicketApi(id: string): Promise<TicketDetail> {
    return request<TicketDetail>(`/api/user/support-tickets/${encodeURIComponent(id)}`, { method: "GET" });
}

/** POST /api/user/support-tickets/{id}/reply 用户回复工单 */
export function replyUserTicketApi(id: string, content: string): Promise<TicketMessage> {
    return request<TicketMessage>(`/api/user/support-tickets/${encodeURIComponent(id)}/reply`, {
        method: "POST",
        body: JSON.stringify({ content }),
    });
}
