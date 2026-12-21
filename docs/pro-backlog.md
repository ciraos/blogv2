# PRO 能力接入现状（备忘）

> 探活记录：2026-12-06（`https://blog.ciraos.top/api`，无鉴权 GET）；状态最后同步：2026-12-21。
> 下表已从「缺口清单」更新为当前接入状态；判定方法与坑见 [api-known-issues.md](./api-known-issues.md) 第四节。
> 已接能力清单见 [api-known-issues.md](./api-known-issues.md) 第三节与 [api-inventory.md](./api-inventory.md)（当前 316 条），
> `src/app/api/**/route.ts` 里指向 `/pro/…` 的代理有 39 个（按文件计）。

## 探活口径（重要）

两种 404 含义完全不同：

| 响应 | 含义 |
|---|---|
| `404 page not found`（纯文本） | Gin 的 NoRoute —— **路由不存在** |
| `{"code":404,"message":"…","data":null}` | 路由存在，是**业务**层面的 404 |
| `401 请求未携带Token，无权限访问` | 路由存在（被鉴权挡住） |

另：Gin 对「方法不匹配」也回 404，所以 GET 探活只能证明 GET 路由，**不能否定 POST/PUT/DELETE**；写接口一律不试。

## 能力清单（2026-12-06 探活后持续更新）

| # | 能力 | 后端现状（实测） | 我们缺什么 | 结论 / 优先级 |
|---|---|---|---|---|
| 1 | **文件分享** | **有**，路径不带 pro：`GET /files/share/my`、`GET /files/share/{id}`、`POST /files/share/create`、`/files/share/{id}/download/{fileId}` | ✅ **已接**：后台文件管理「分享」创建弹窗（密码 / 下载限制，创建后直接展示链接）、公开分享页 `/share/[id]`（密码校验 + 文件下载）；`GET /files/share/my` 代理已有，暂无独立「我的分享」管理页 | 已实现 |
| 2 | **前台商品 / 会员** | **有**：`GET /pro/products`、`/pro/products/{id}`、`/pro/membership/plans`、`/pro/membership/my`、`/pro/orders`、`/pro/support/tickets/my`（用户侧工单列表） | ✅ **已接**：会员页在线开通（下单 / 二维码 / 轮询）、商品列表 + 详情 + 立即购买 + 订单找回、用户中心「我的工单」列表 / 详情 / 回复 | 已实现；支付未配置时下单弹窗会提示暂无可用的支付方式 |
| 3 | **支付链路** | `GET /pro/payment/status`（公开）、`POST /pro/payment/membership/order`、`POST /pro/payment/product/order`、`GET /pro/payment/order/{order_no}`、`POST /pro/payment/product/recover`（路径来自官方前端 JS chunk） | ✅ 前台支付弹窗已接：支付宝 / 微信支付、二维码或跳转支付页、轮询订单状态、订单找回 | 仍依赖后台配置支付商户号；未在线上完成真实支付联调 |
| 4 | **图片样式（PRO）** | 社区接口就够：`/policies/{id}/image-styles` → 401、`/thumbnail/regenerate`（+ `/directory`）→ 401；`/pro/admin/image-styles/cache/warm` → 不存在 | 我们已有「图片样式缓存」管理页；缺的只是样式**编辑 / 预览 UI**，不是新接口 | 不算缺口，降级为「样式编辑器 UI 优化」 |

## 接任何一个之前先确认

1. 远端路径以「已跑通的 `route.ts`」或后端 / 官方前端代码为准，不要照 swagger / Apifox 抄（PRO 整套都不在社区版 swagger 里）。
2. 鉴权：这些接口都要管理员或登录态，经本仓库同源代理（`adminProxyFetch` / `authedProxyFetch` / `rawAdminProxyFetch`，流式响应用 `raw`）。
3. 写接口**禁止**拿线上当实验田探活（api-known-issues §四 第 4 条）。
4. 新增代理后跑 `pnpm api:inventory` 重新生成 [api-inventory.md](./api-inventory.md) 并一起提交。
5. 需要登录态验证的接口（下单、工单等）仍要人工在浏览器登录后再测；写接口禁止拿线上当实验田。
