import assert from "node:assert/strict";
import test from "node:test";

import {
    CAPTCHA_FIELD_KEYS,
    getCaptchaConfigApi,
    getImageCaptchaApi,
    pickCaptchaFields,
} from "../src/lib/captcha.ts";
import {
    getAdminLinksForSortApi,
    isSameLinkOrder,
    toLinkSortItems,
    updateAdminLinkSortApi,
} from "../src/lib/api-links.ts";

async function withFetch(
    mock: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
    run: () => Promise<void>
) {
    const original = globalThis.fetch;
    globalThis.fetch = mock as typeof fetch;
    try {
        await run();
    } finally {
        globalThis.fetch = original;
    }
}

test("pickCaptchaFields 只透传白名单验证码字段，并裁剪图形验证码答案", () => {
    assert.deepEqual(
        pickCaptchaFields({
            image_captcha_id: " id1 ",
            image_captcha_answer: " 42 ",
            turnstile_token: "",
            geetest_lot_number: "lot",
            username: "admin",
            junk: 1,
        }),
        { image_captcha_id: " id1 ", image_captcha_answer: "42", geetest_lot_number: "lot" }
    );
    assert.deepEqual(pickCaptchaFields(null), {});
    assert.deepEqual(pickCaptchaFields("not-object"), {});
    assert.equal(CAPTCHA_FIELD_KEYS.includes("image_captcha_id"), true);
});

test("getCaptchaConfigApi 规范化 provider，异常响应抛错", async () => {
    await withFetch(
        async () =>
            Response.json({
                code: 200,
                data: { provider: "turnstile", turnstile_site_key: "site-key" },
            }),
        async () => {
            const config = await getCaptchaConfigApi();
            assert.deepEqual(config, { provider: "turnstile", turnstile_site_key: "site-key" });
        }
    );
    await withFetch(
        async () => Response.json({ code: 200, data: { provider: "weird" } }),
        async () => {
            assert.equal((await getCaptchaConfigApi()).provider, "none");
        }
    );
    await withFetch(
        async () => Response.json({ code: 500, message: "验证码服务异常", data: null }),
        async () => {
            await assert.rejects(() => getCaptchaConfigApi(), /验证码服务异常/);
        }
    );
});

test("getImageCaptchaApi 校验返回数据完整性", async () => {
    await withFetch(
        async () =>
            Response.json({
                code: 200,
                data: { captcha_id: "c1", image_base64: "data:image/png;base64,AAAA" },
            }),
        async () => {
            assert.deepEqual(await getImageCaptchaApi(), {
                captcha_id: "c1",
                image_base64: "data:image/png;base64,AAAA",
            });
        }
    );
    await withFetch(
        async () => Response.json({ code: 200, data: { captcha_id: "c1" } }),
        async () => {
            await assert.rejects(() => getImageCaptchaApi(), /返回数据不完整/);
        }
    );
});

test("友链排序客户端：toLinkSortItems / isSameLinkOrder 与排序权重换算", () => {
    const links = [{ id: 10 }, { id: 20 }, { id: 30 }];
    assert.deepEqual(toLinkSortItems(links as never), [
        { id: 10, sort_order: 3 },
        { id: 20, sort_order: 2 },
        { id: 30, sort_order: 1 },
    ]);
    assert.equal(isSameLinkOrder(links as never, links as never), true);
    assert.equal(isSameLinkOrder(links as never, [links[1], links[0], links[2]] as never), false);
    assert.equal(isSameLinkOrder(links as never, links.slice(0, 2) as never), false);
});

test("友链排序客户端：请求走同源代理并正确解析信封 / 错误", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    await withFetch(
        async (input, init) => {
            calls.push({ url: String(input), init });
            if (String(input).includes("?") && init?.method === "GET") {
                return Response.json({ code: 200, message: "ok", data: { list: [], total: 0 } });
            }
            return Response.json({ code: 200, message: "ok", data: null });
        },
        async () => {
            await getAdminLinksForSortApi();
            assert.equal(calls[0].url, "/api/admin/links?page=1&pageSize=1000");
            assert.equal(calls[0].init?.method, "GET");
            assert.equal(calls[0].init?.cache, "no-store");

            await updateAdminLinkSortApi([{ id: 1, sort_order: 2 }]);
            assert.equal(calls[1].url, "/api/admin/links/sort");
            assert.equal(calls[1].init?.method, "PUT");
            assert.equal(new Headers(calls[1].init?.headers).get("Content-Type"), "application/json");
            assert.deepEqual(JSON.parse(String(calls[1].init?.body)), { items: [{ id: 1, sort_order: 2 }] });
        }
    );

    await withFetch(
        async () => Response.json({ code: 500, message: "排序服务不可用", data: null }),
        async () => {
            await assert.rejects(() => updateAdminLinkSortApi([{ id: 1, sort_order: 1 }]), /排序服务不可用/);
        }
    );
    await withFetch(
        async () => {
            throw new Error("offline");
        },
        async () => {
            await assert.rejects(() => getAdminLinksForSortApi(), /网络请求失败/);
        }
    );
});
