# 后端接口：文档与真实情况的差异（实测记录）

> 结论先放前面：**这个仓库里没有一份后端接口文档是可信的。**
> 唯一可信的事实源是代码本身 —— [api-inventory.md](./api-inventory.md)（由 `pnpm api:inventory` 从
> `src/app/api/**/route.ts` + `src/lib/api*.ts` 扫描生成，303 条）。
>
> 三份"文档"的可信度：
>
> | 来源 | 现状 | 能不能用来判定「后端有没有 X」 |
> | --- | --- | --- |
> | `scripts/swagger.yaml` | 社区版部分导出（216 条），含一批线上已 404 的旧路径，PRO 模块整套缺失 | ❌ 不能 |
> | Apifox 分享文档（`s.apifox.cn/e8218a9e-…`） | 覆盖社区版 + 部分 PRO，但**插件 / 缓存管理 / 社区问答 / 知识库 / 会员 / 工单 / 图片样式 都没有** | ⚠️ 只能当"有"的证据，不能当"没有"的证据 |
> | `src/app/api/**/route.ts` | 线上跑通过的 211 个同源代理 | ✅ 这才是事实源 |

## 一、文档路径过时（实测对照）

探活方式：对 `https://<站点>/api` 发**无鉴权 GET**，`401` = 路由存在（被鉴权挡住）、`404` = 路由不存在。
（注意：gin 对"方法不匹配"也返回 404，所以这套探活只能证明 GET 路由，不能否定 POST/PUT/DELETE —— 见第四节。）

| swagger 文档写的 | 线上真实 | 实测 |
| --- | --- | --- |
| `GET /storage-policies` | `GET /policies` | `/storage-policies` → 404　`/policies` → 401 |
| `GET /albums`、`/albums/{id}` | `GET /albums/get`、`POST /albums/add`、`PUT /albums/update/{id}`、`DELETE /albums/delete/{id}` | `/albums` → 404　`/albums/get` → 401 |
| `GET /files` | `GET /file` | `/files` → 404　`/file` → 401 |
| `GET /file/folder-tree/{id}`、`GET /file/folder-size/{id}` | `GET /folder/tree/{id}`、`GET /folder/size/{id}` | `/file/folder-tree/1` → 404　`/folder/tree/1` → 401 |
| `GET /thumbnail/sign/{id}` | `GET /thumbnail/{id}` | `/thumbnail/sign/x` → 404　`/thumbnail/x` → 401 |
| `GET /public/search` | `GET /search`（**无** `/public` 前缀） | `/public/search?q=a` → 404　`/search?q=a` → 200 |

代码里对这些偏差有逐条取证（改之前先读）：

- [`albums/get/route.ts`](../src/app/api/admin/albums/get/route.ts) —— 「线上是 `/albums/get` 与 `/albums/add`（实测；swagger 里的 `/albums` 是旧版）」
- [`storage-policies/route.ts`](../src/app/api/admin/storage-policies/route.ts) —— 引 `router.go:528`，并说明官方前端"PRO 资源 + 社区版 OneDrive"混用
- [`search/route.ts`](../src/app/api/search/route.ts) —— 线上无 `/public` 前缀

## 二、文档完全没有的能力

| 能力 | 我们的接口 | 文档状态 | 证据 |
| --- | --- | --- | --- |
| 插件 | `/admin/plugins`、`/admin/plugins/{id}/{enable,disable,reload,config}`、`/admin/plugins/install` | swagger 无、Apifox 无 | 线上 `GET /admin/plugins` → 401；后端 `cmd/server/app.go:739` 注册 |
| 缓存清理 | `POST /admin/cache/manage`（`type: page\|image\|index`） | swagger 只有 `revalidate` / `status` | 后端 `cmd/server/cache_management.go:27` |
| 存储策略 | `/policies*`（含 `/policies/authorize/onedrive`、`/policies/{id}/image-styles`） | 文档写的是 `/storage-policies*`（已 404） | 见第一节 |
| 文档系列 | `GET /public/doc-series/{id}/articles` | swagger 无任何 doc-series 路径 | 后端 `router.go:330` |
| 社区问答 | `/pro/community-qa/config`、`/pro/admin/community-qa/{questions,answers,config}`、`/pro/admin/community-qa/{type}/{id}/moderation` | Apifox 只有 `community_qa.enable` 配置键，没有任何管理接口 | 前端 chunk 反查 + 实测 `GET /api/pro/community-qa/questions` → 200 |
| 友链批量删除 | `DELETE /links/batch-delete` | 无 | — |
| **PRO 全套 71 条** | `/pro/admin/{essays,moments,donations,membership,products,orders,support,knowledge,stock,variants,ai/writing}`、`/pro/payment/config/*`、`/pro/notifications/*` | swagger 是社区版导出，PRO 一条没有 | 实测 `GET /pro/admin/knowledge/stats`、`/pro/admin/moments/fetch-status` → 均 401 |

## 三、文档有、前端还没接（可做清单）

按价值排序，接口名取自 swagger / Apifox：

> PRO 版专属的缺口（文件分享、社区问答、前台商品/会员购买、支付链路、图片样式编辑）单独记在
> [pro-backlog.md](./pro-backlog.md)，不在这张表里重复。

| 功能 | 接口 | 现状 |
| --- | --- | --- |
| ~~忘记密码~~ | `POST /auth/check-email`、`/auth/forgot-password`、`/auth/reset-password` | ✅ 已接入（`/forgot-password`、`/reset-password`），见第五节关于 check-email 的坑 |
| ~~评论点赞~~ | `POST /public/comments/{id}/like`、`/unlike` | ✅ 已接入（评论区按钮 + 本机记账） |
| **评论验证码** | `GET /public/captcha/config`、`/public/captcha/image` | 没接，见第六节风险 |
| 订阅 | `/public/subscribe`、`/public/subscribe/code`、`/public/unsubscribe/{token}` | 未接 |
| 后台测试邮件 | `POST /settings/test-email` | ✅ 已接入（设置 → 邮件服务 → SMTP 配置下方的「发送测试邮件」） |
| 统计热门页面 | `GET /statistics/top-pages` | 未接（与仪表盘「访问日志」卡信息高度重叠，暂不做） |
| 首页推荐 / 按 URL 取文章 | `GET /public/articles/home`、`/public/articles/by-url` | 未接（首页顶部区已被刻意停用，无落点） |
| 友链审核 | `PUT /links/{id}/review` | ✅ 已接入（友链列表待审行显示 通过 / 拒绝） |
| 友链排序 | `PUT /links/sort` | 未接（需要拖拽排序 UI，单独排期） |
| 文件预览 / 直出 | `GET /file/preview-urls`、`/file/serve-content`、`/file/download-info/{id}`、`POST /file/upload/finalize` | 未接 |
| 代理服务 | `GET /proxy/download`、`/proxy/test` | 未接 |
| 微信 JSSDK | `GET /wechat/jssdk/config`、`/wechat/jssdk/status` | 未接 |
| 静态模式 / SSR 主题 | `GET /theme/static-mode`、`/api/admin/ssr-theme/*` | 未接 |
| 版本信息 | `GET /public/version`、`/version/string` | 未接（后台侧栏显示的是**前端** `APP_VERSION`） |

## 四、判定接口是否存在，必须注意的坑

1. **gin 对方法不匹配返回 404**：`GET /api/auth/login` 和 `GET /api/settings/update` 这两个只注册 POST 的路由，用 GET 探活都是 404。
   所以"GET 404"只说明**没有对应 GET 路由**，不能否定 POST/PUT/DELETE。
2. 曾经据此把**会员 / 工单 / 知识库 / 插件**判成"后端没有"，是错的（现在都已在后台接上）。
3. 要判定写接口，只能看三者之一：后端 `internal/infra/router/router.go` / `cmd/server/app.go`、
   官方前端 `src/lib/api/*.ts`、或者本仓库已经跑通的 `route.ts`。
4. 探活只对**读**接口安全。写接口禁止拿来试（本仓库铁律）。

## 五、已接入但**返回值不可信**：`GET /auth/check-email`

文档写的是「邮箱是否已被注册 → `data.exists`」。实测（2026-10，blog.ciraos.top）：

| 邮箱 | `data.exists` |
| --- | --- |
| `ciraos@yeah.net`（站长邮箱） | `true` |
| `nobody-9f3k@example.com`（明显不存在） | `true` |
| `a@b.co`（不存在） | `true` |

三个全 `true`，`message` 也都是「请继续登录或选择注册」。也就是说这个字段目前**没有区分度**，
语义要么是反的（"可用"），要么后端只做了格式校验。

因此：找回密码流程**不**用它做预检（[forgot-password-page.tsx](../src/components/(auth)/forgot-password-page.tsx) 顶部有说明），
统一走远端防枚举口径「如果该邮箱已注册…」。代理路由 `GET /api/auth/check-email` 仍然保留
（注册页查重迟早要用），但**用之前必须先确认这个字段的真实语义**，别照着文档猜。

## 六、已知风险：人机验证一开就废评论区

- 后台「系统设置 → 高级功能 → 人机验证」可以改 `captcha.provider`（`none` / `geetest` / `turnstile`）。
- 但**前台评论表单没有接入任何验证码**：既没有 `/public/captcha/image` 控件，提交体也不带 `captcha_id` / `code`
  （`captcha` 在 `src/components/` 下 0 命中）。
- 线上当前值是 `captcha.provider = none`，所以还没出事；**一旦改成 geetest / turnstile，评论提交会被后端拒绝，
  而前台没有任何提示**。
- 处理方式：设置页该分区已加黄色警告条（`SettingsSection.warning`）。真正接入验证码前不要打开。
- `image_captcha.length` / `image_captcha.expire` 同理 —— 是给 `/public/captcha/image` 用的，前台没接。

## 七、`/admin/<乱写>` 的 404 语义（已修复）

`src/app/admin/[...rest]/page.tsx` 是兜底页：它让「/admin 下不存在的路径」也能匹配到一个真路由，
从而套着后台外壳渲染 404 界面（否则 Next 会从 4 个根布局里随便挑一个，实测挑中 `(blog)`，
变成「前台导航 + 后台 404 文案」那种俩 404 拼一起的样子）。缺陷是**状态码永远是 200**。

现在的实现（双保险）：

1. `next.config.ts` 的 `collectAdminRouteRegexps()` 扫描 `src/app/admin` 生成「后台已有路由」的正则表
   （动态段 → `[^/]+`，catch-all 不参与），构建期注入 `env.APP_ADMIN_ROUTE_REGEXPS`；
2. `src/proxy.ts` 对 `GET/HEAD` 的 `/admin/*` 判定：不在表里 → 
   `NextResponse.rewrite("/admin/not-found-view", { status: 404 })` —— **状态码真 404**，
   而落点页在 admin 目录里，所以**外壳仍是后台的**；
3. `src/app/admin/not-found-view/page.tsx` + `components/admin/admin-not-found-view.tsx` 承载界面；
   `[...rest]` 保留作安全网（路由表为空时 `isKnownAdminRoute` 一律放行，不会误杀）。

实测（临时旁路后台鉴权后，`Cookie: token=bogus`）：`/admin/zzz-not-exist` → **404** 且渲染出后台
404 界面（侧边栏仍在）；`/admin/post-management` → 200；还原鉴权后 `/admin/zzz-not-exist` → 307 到登录页。

⚠️ 两个坑，改这块之前先看：

- **必须先用 `startsWith("/admin")` 锁范围**：漏了就把全站每个路径都当成「不存在的后台页」，
  实测表现是 `/`、`/login` 全部 307 回 `/login`（本次改造踩过）；
- **改 `next.config.ts` 的 env 必须整进程重启 dev**：Next 的「config 变更自动重启」不重新注入 env，
  自动重启后 proxy 读到 `undefined`（本次也踩过）。`scripts/check-admin-routes.mjs` 可离线校验路由表。

## 八、数据层重构记录（2026-10）

这一轮把「同一个东西写了很多份」的地方收敛掉了，都是机械改动、零行为变更（唯一例外见下）：

| 项 | 之前 | 现在 |
| --- | --- | --- |
| 公共 HTTP 客户端 | `lib/api.ts` 的 `request()` **没导出**，19 个 `api-*.ts` 各复制一份（16 份 fetch helper、13 份信封类型、3 份 `unwrapList`、5 个自造错误类） | `request()` / `ApiResponse<T>` / `ApiEnvelope<T>` / `unwrapList()` 统一从 [api.ts](../src/lib/api.ts) 导出，`api-*.ts` 全部改导入；净 **−379 行** |
| 错误类型 | `api.ts` 的 `ApiError` 与 `api-cache.ts` 另造的 `ApiError` 是两个类，跨模块 `instanceof` 失效 | 只剩 [api.ts](../src/lib/api.ts) 一个 `ApiError`；`CommunityQa*Error` / `*IoApiError` 因组件里有 `instanceof` 判断、语义也不同，保留 |
| cookie 名 | `lib/auth.ts` 定义了 `ACCESS_TOKEN_KEY`，但 28 个文件直接写 `"token"`，改常量不生效 | 全部改用常量（`.get(ACCESS_TOKEN_KEY)`、`AUTH_COOKIES` 用三个常量） |
| 令牌续期 | `refreshTokenApi()` 存在但**从未被调用**，也没有 `/api/auth/refresh` 路由 | 删掉该死函数，在原处留一段说明「要真做需要哪三步、为什么现在不做」（读 `refresh_token` cookie → 转发 `/auth/refresh` → 重写 cookie；没有有效账号无法验证） |
| 重查询去重 | 「一页渲染打 3 次 `/public/articles` + 2 次归档」：layout/header-data、侧边栏标签卡与归档卡、页面各取一遍（`getAllPublicArticlesApi` 最多 20 页 × 50 条） | 新增 [lib/public-content-cache.ts](../src/lib/public-content-cache.ts)，用 React `cache()` 做**同请求**去重（不加跨请求缓存，避免「后台改完前台还是旧的」）；7 个调用点切过去 |
| 死代码 | `utils/markdown2html.ts`（0 字节）、`site-header`、`aside`、`nav-documents`、`section-cards`、`chart-area-interactive`、`data-table`、`stat-card`、`home-top`、`essay-timeline`、`comments-timeline`、`timeline-shell`（后两个删掉后 `timeline-shell` 变孤儿） | 全部删除（删前 grep 确认除注释外无引用） |
| 重复路由 | `/admin/image-styles` 与 `/admin/image-styles/cache` 两份**内容相同**的页面 | `/admin/image-styles` 改成 `redirect()` 到 `/cache`，实现只留一份 |

唯一可观察的行为差异：`api-plugins.ts` 原本地 request 会多发一个 `Accept: application/json`，
合并后在 [api.ts](../src/lib/api.ts) 的 `request()` 里统一带上（远端 gin 不校验，等价）。

## 九、维护规则

1. 新增任何远端接口 → 在 `route.ts` 写代理 → `pnpm api:inventory` 重新生成 [api-inventory.md](./api-inventory.md) 并一起提交。
2. `pnpm api:inventory:check` 会拦住**已废弃路径**（`/storage-policies`、`/albums`、`/files`、`/file/folder-*`、
   `/thumbnail/sign/*`、`/public/search`），CI 里也跑这一条。
3. 本文件里的实测结论如果要改，必须**带新的实测证据**（日期 + 状态码 / 源码行号），不要凭印象改回文档说法。
