# PRO 版还没接入的能力（备忘）

> 记录：2026-12-06（探活复核：同日，`https://blog.ciraos.top/api`，无鉴权 GET）。
> **先记下来，还没做**。判定方法与坑见 [api-known-issues.md](./api-known-issues.md) 第四节。
> 已经接进来的 PRO 能力见 [api-known-issues.md](./api-known-issues.md) 第三节，以及 `src/app/api/**/route.ts` 里指向 `/pro/…` 的 42 个代理。

## 探活口径（重要）

两种 404 含义完全不同：

| 响应 | 含义 |
|---|---|
| `404 page not found`（纯文本） | Gin 的 NoRoute —— **路由不存在** |
| `{"code":404,"message":"…","data":null}` | 路由存在，是**业务**层面的 404 |
| `401 请求未携带Token，无权限访问` | 路由存在（被鉴权挡住） |

另：Gin 对「方法不匹配」也回 404，所以 GET 探活只能证明 GET 路由，**不能否定 POST/PUT/DELETE**；写接口一律不试。

## 缺口清单（2026-12-06 复核后）

| # | 能力 | 后端现状（实测） | 我们缺什么 | 结论 / 优先级 |
|---|---|---|---|---|
| 1 | **文件分享** | **有**，路径不带 pro：`GET /files/share/my` → 401（我的分享列表）、`GET /files/share/{id}` → 业务 404「分享不存在」、`/files/share/create` 同上（POST 写接口，未试） | 后台「分享」按钮的创建弹窗（密码 / 有效期）、我的分享列表、前台下载页（输密码 → 取下载地址） | **可以做**。P1 |
| 2 | **社区问答（community-qa）** | **没有**：`/pro/community-qa/config`、`/pro/community-qa/questions`、`/pro/community-qa/answers`、`/pro/admin/community-qa/*` 全部 `404 page not found`（api-known-issues 里那条「→ 200」是更早的实测，现已不成立） | —— | **做不了**，等后端提供；从待办里移除 |
| 3 | **前台商品 / 会员** | **有**：`GET /pro/products` → 200（空列表）、`GET /pro/products/{公共ID}` → 存在（拿非 ID 会回 500「无效的商品ID」）、`GET /pro/membership/plans` → 200、`GET /pro/membership/my` → 401、`GET /pro/orders` → 401 | 前台商品列表 / 详情、会员套餐页、我的订单、我的会员；下单接口估计是 `POST /pro/orders`（未验证） | **可以做**，页面工作量大。P2 |
| 4 | **支付链路** | **部分有**：`GET /pro/payment/config/details` → 401（存在）；`/pro/payment/config`、`/pro/payment/methods` → 不存在 | 支付方式选择、发起支付、回调 / 轮询、订单状态。**联调需要能改后端回调地址 + 真实商户号 + 管理员权限** | **可以做但风险最高**，没有可用管理员账号前不要动。P3 |
| 5 | **图片样式（PRO）** | 社区接口就够：`/policies/{id}/image-styles` → 401、`/thumbnail/regenerate`（+ `/directory`）→ 401；`/pro/admin/image-styles/cache/warm` → 不存在 | 我们已有「图片样式缓存」管理页；缺的只是样式**编辑 / 预览 UI**，不是新接口 | **不算缺口**，降级为「样式编辑器 UI 优化」 |

## 接任何一个之前先确认

1. 远端路径以「已跑通的 `route.ts`」或后端 / 官方前端代码为准，不要照 swagger / Apifox 抄（PRO 整套都不在社区版 swagger 里）。
2. 鉴权：这些接口都要管理员或登录态，经本仓库同源代理（`adminProxyFetch` / `authedProxyFetch` / `rawAdminProxyFetch`，流式响应用 `raw`）。
3. 写接口**禁止**拿线上当实验田探活（api-known-issues §四 第 4 条）。
4. 新增代理后跑 `pnpm api:inventory` 重新生成 [api-inventory.md](./api-inventory.md) 并一起提交。
5. 目前没有可用的管理员账号（`test@ciraos.top` 的密码已改），凡是要登录才能验证的（分享创建、下单、支付）都只能先读代码 / 反查官方前端。
