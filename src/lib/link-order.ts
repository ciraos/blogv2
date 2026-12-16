import type { FriendLink } from "@/types/links";

/**
 * 友链统一排序：`sort_order` 降序（后台「排序权重」大的在前）；
 * 没设权重（值是 0 / 缺省）时按 `id` 降序（后添加的在前）。
 *
 * 前台 /link 与后台友链管理列表都走这一个比较器，保证管理员看到的顺序 = 访客看到的顺序。
 * 现状：线上所有友链的 sort_order 都是 0，所以实际效果就是按 id 降序（新友链在前）。
 */
export function compareFriendLinks(
    a: Pick<FriendLink, "id" | "sort_order">,
    b: Pick<FriendLink, "id" | "sort_order">
): number {
    return (b.sort_order ?? 0) - (a.sort_order ?? 0) || b.id - a.id;
}
