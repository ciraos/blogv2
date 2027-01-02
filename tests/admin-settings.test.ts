import assert from "node:assert/strict";
import test from "node:test";

import {
    maskAiProfileKey,
    buildSettingsBaseline,
    buildSettingsPayload,
    isFieldDirty,
    isSecretMask,
    normalizeSkinId,
    readConfigPath,
    recallAiProfileKey,
    resolveTokenPreview,
    skinPresetTokens,
    toFormValue,
} from "../src/lib/admin-settings.ts";

test("readConfigPath 按点号读取嵌套公开配置", () => {
    const config = {
        APP_NAME: "葱苓小筑",
        footer: { socialBar: { left: "1" } },
        page: { one_image: { config: { home: { enable: false } } } },
    };
    assert.equal(readConfigPath(config, "APP_NAME"), "葱苓小筑");
    assert.equal(readConfigPath(config, "footer.socialBar.left"), "1");
    assert.equal(readConfigPath(config, "page.one_image.config.home.enable"), false);
    assert.equal(readConfigPath(config, "page.one_image.config.home.missing"), undefined);
    assert.equal(readConfigPath(null, "APP_NAME"), undefined);
});

test("toFormValue 解析布尔 / 字符串列表 / JSON / AI Profile 掩码", () => {
    assert.equal(toFormValue({ key: "flag", label: "开关", type: "boolean" }, "true"), true);
    assert.equal(toFormValue({ key: "flag", label: "开关", type: "boolean" }, "1"), true);
    assert.equal(toFormValue({ key: "flag", label: "开关", type: "boolean" }, "false"), false);
    assert.equal(toFormValue({ key: "flag", label: "开关", type: "boolean" }, null), false);

    assert.deepEqual(
        toFormValue({ key: "lines", label: "列表", type: "stringlist" }, " a \n b \n"),
        ["a", "b"]
    );
    assert.deepEqual(
        toFormValue({ key: "list", label: "列表", type: "list" }, "not-json"),
        []
    );
    assert.equal(
        toFormValue({ key: "obj", label: "对象", type: "json" }, '{"a":1}'),
        '{\n  "a": 1\n}'
    );

    const profiles = toFormValue(
        { key: "ai_profiles", label: "AI", type: "list" },
        [{ id: "p1", name: "N", provider: "openai", api_key: "sk-1234567890abcdef" }]
    );
    assert.equal(Array.isArray(profiles), true);
    const profile = (profiles as Record<string, unknown>[])[0];
    assert.equal(profile.id, "p1");
    assert.equal(profile.api_key, "");
    assert.equal(profile.has_api_key, true);
    assert.equal(profile.api_key_masked, maskAiProfileKey("sk-1234567890abcdef"));
    assert.ok(!JSON.stringify(profiles).includes("sk-1234567890abcdef"));
    // 明文只留在内存缓存里，供「显示」按钮取回
    assert.equal(recallAiProfileKey("p1"), "sk-1234567890abcdef");
    assert.equal(recallAiProfileKey("missing"), "");
});

test("maskAiProfileKey / isSecretMask 处理各种长度的密钥", () => {
    assert.equal(maskAiProfileKey(""), "");
    assert.equal(maskAiProfileKey("short"), "*****");
    assert.equal(maskAiProfileKey("12345678"), "********");
    assert.equal(maskAiProfileKey("sk-1234567890abcdef"), "sk-************cdef");
    assert.equal(isSecretMask("********"), true);
    assert.equal(isSecretMask("****"), true);
    assert.equal(isSecretMask(""), false);
    assert.equal(isSecretMask("abc"), false);
});

test("buildSettingsBaseline / isFieldDirty 识别改动与敏感项特例", () => {
    const config = {
        APP_NAME: "测试站",
        page: {
            one_image: {
                config: {
                    home: { enable: false, mainTitle: "旧标题" },
                },
            },
        },
    };
    const base = buildSettingsBaseline(config);
    assert.equal(base.APP_NAME, "测试站");
    assert.equal(base["page.one_image.config.home.enable"], false);
    assert.equal(base["page.one_image.config.home.mainTitle"], "旧标题");

    const titleField = { key: "page.one_image.config.home.mainTitle", label: "主标题", type: "text" } as const;
    assert.equal(isFieldDirty(titleField, { ...base, "page.one_image.config.home.mainTitle": "新标题" }, base), true);
    assert.equal(isFieldDirty(titleField, base, base), false);
    assert.equal(
        isFieldDirty({ key: "x", label: "只读", type: "text", disabled: true }, { ...base, x: "changed" }, base),
        false
    );

    const secretField = { key: "SECRET", label: "密钥", type: "text", sensitive: true } as const;
    const secretBase = { SECRET: "********" };
    assert.equal(isFieldDirty(secretField, { SECRET: "" }, secretBase), false);
    assert.equal(isFieldDirty(secretField, { SECRET: "new-secret" }, secretBase), true);
});

test("buildSettingsPayload 合并整段 JSON，保留未改动的同段字段", () => {
    const config = {
        page: {
            one_image: {
                config: {
                    home: { enable: false, mainTitle: "旧标题" },
                    archives: { enable: true },
                },
            },
        },
    };
    const fields = [
        { key: "page.one_image.config.home.enable", label: "启用", type: "boolean" } as const,
        { key: "page.one_image.config.home.mainTitle", label: "主标题", type: "text" } as const,
    ];
    const base = buildSettingsBaseline(config);
    const draft = { ...base, "page.one_image.config.home.mainTitle": "新标题" };
    const dirty = fields.filter((field) => isFieldDirty(field, draft, base));
    assert.deepEqual(
        dirty.map((field) => field.key),
        ["page.one_image.config.home.mainTitle"]
    );
    const payload = buildSettingsPayload(dirty, draft, config, fields);
    assert.deepEqual(JSON.parse(payload["page.one_image.config"]), {
        home: { enable: false, mainTitle: "新标题" },
        archives: { enable: true },
    });
    // 非整段字段按原样提交字符串 / 布尔值
    assert.equal("page.one_image.config.home.enable" in payload, false);
});

test("buildSettingsPayload 整段 JSON 中的 list 字段按数组提交，不会变成 [object Object]", () => {
    const config = {
        HOME_TOP: {
            title: "生活明朗",
            category: [{ name: "分类", path: "/categories/1", icon: "fa6-solid:shapes", background: "", isExternal: false }],
        },
    };
    const fields = [
        { key: "HOME_TOP.title", label: "主标题", type: "text" } as const,
        { key: "HOME_TOP.category", label: "分类入口", type: "list" } as const,
    ];
    const base = buildSettingsBaseline(config);
    const nextCategory = [
        { name: "分类", path: "/categories/1", icon: "fa6-solid:shapes", background: "", isExternal: false },
        { name: "标签", path: "/tags", icon: "fa6-solid:tags", background: "", isExternal: true },
    ];
    const draft = { ...base, "HOME_TOP.category": nextCategory };
    const dirty = fields.filter((field) => isFieldDirty(field, draft, base));
    assert.deepEqual(dirty.map((field) => field.key), ["HOME_TOP.category"]);
    const payload = buildSettingsPayload(dirty, draft, config, fields);
    const parsed = JSON.parse(payload.HOME_TOP) as { title: string; category: unknown };
    assert.equal(parsed.title, "生活明朗");
    assert.deepEqual(parsed.category, nextCategory);
    assert.equal(JSON.stringify(parsed).includes("[object Object]"), false);
});

test("皮肤与令牌预览：非法皮肤回退默认，覆盖项只保留白名单令牌", () => {
    const defaultSkin = normalizeSkinId(null);
    assert.equal(normalizeSkinId("toString"), defaultSkin);
    assert.equal(normalizeSkinId("not-a-skin"), defaultSkin);

    const preset = skinPresetTokens(defaultSkin);
    const firstToken = Object.keys(preset.light)[0] as keyof typeof preset.light;
    const preview = resolveTokenPreview(defaultSkin, {
        light: { [firstToken]: "  #123456  ", unknown_token: "#fff" },
        dark: {},
    } as never);
    assert.equal(preview.light[firstToken], "#123456");
    assert.equal(preview.dark[firstToken], preset.dark[firstToken]);
    assert.equal("unknown_token" in preview.light, false);
});
