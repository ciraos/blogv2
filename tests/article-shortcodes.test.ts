import assert from "node:assert/strict";
import test from "node:test";

import {
    isPlaceholderExample,
    maskCodeRegions,
    parseParams,
} from "../src/lib/article-shortcodes.ts";
import {
    buildChatHtml,
    hasUnrenderedShortcodes,
    parseChatBody,
    renderMathInHtml,
    renderShortcodesToHtml,
    splitSegmentedBlocks,
    splitTabSections,
} from "../src/lib/article-shortcodes-render.ts";

test("renderShortcodesToHtml 渲染 btn / linkcard / tip 三类短代码", () => {
    const btn = renderShortcodesToHtml(
        `{btn url="https://example.com" text="点我" color=blue style=flat layout=block}`
    );
    assert.match(btn, /class="btn-container"/);
    assert.match(btn, /class="btn-anzhiyu btn-blue"/);
    assert.match(btn, /href="https:\/\/example\.com"/);
    assert.match(btn, /<span>点我<\/span>/);
    assert.equal(hasUnrenderedShortcodes(btn), false);

    const linkcard = renderShortcodesToHtml(
        `{linkcard url="https://example.com" title="示例" sitename="Example" tips="tip"}`
    );
    assert.match(linkcard, /class="anzhiyu-tag-link"/);
    assert.match(linkcard, /示例/);
    assert.match(linkcard, /Example/);

    const tip = renderShortcodesToHtml(`{tip theme=info content="提示内容"}正文{/tip}`);
    assert.match(tip, /class="anzhiyu-tip-wrapper"/);
    assert.match(tip, /data-content="提示内容"/);
    assert.match(tip, /<span class="anzhiyu-tip-text">正文<\/span>/);
});

test("renderShortcodesToHtml 不碰代码块里的短代码与占位示例", () => {
    const fenced = [
        "```",
        `{btn url="https://example.com" text="示例"}`,
        ":::tabs",
        "== 示例",
        ":::",
        "```",
    ].join("\n");
    const rendered = renderShortcodesToHtml(fenced);
    assert.ok(rendered.includes(`{btn url="https://example.com" text="示例"}`));
    assert.ok(!rendered.includes("btn-anzhiyu"));

    const masked = maskCodeRegions(fenced);
    assert.ok(!masked.includes("{btn"));
    assert.ok(masked.length >= fenced.length - 10);

    // 官方文档里的占位示例不参与渲染（避免把教程示例替换成真按钮）
    const placeholder = `{btn url="https://example.com" text="按钮文字"}`;
    assert.equal(hasUnrenderedShortcodes(placeholder), true);
    assert.equal(renderShortcodesToHtml(placeholder).trim(), placeholder);
});

test("parseParams / isPlaceholderExample 处理引号参数与占位判定", () => {
    assert.deepEqual(parseParams(`url="https://a.com" text=hi color=blue`, ["url", "text", "color"]), {
        url: "https://a.com",
        text: "hi",
        color: "blue",
    });
    assert.equal(isPlaceholderExample({ url: "https://example.com", text: "按钮文字" }), true);
    assert.equal(isPlaceholderExample({ url: "https://real.example.com", text: "真的按钮" }), false);
});

test("splitTabSections 只按第 0 层的 == 分段，并去掉 tab 语法前缀", () => {
    const body = [
        "== tab 预览",
        ":::steps",
        "== 装 ffmpeg",
        "内容",
        ":::",
    ].join("\n");
    const sections = splitTabSections(body);
    assert.equal(sections.length, 1);
    assert.equal(sections[0].title, "预览");
    assert.ok(sections[0].body.includes("== 装 ffmpeg"));
    assert.ok(sections[0].body.includes(":::steps"));
});

test("splitSegmentedBlocks 正确配对 tabs / 代码围栏里的 :::", () => {
    const markdown = [
        ":::tabs",
        "== 标签A",
        "内容 A",
        "```",
        ":::",
        "```",
        "== 标签B",
        "内容 B",
        ":::",
    ].join("\n");
    const parts = splitSegmentedBlocks(markdown);
    assert.equal(parts.length, 1);
    assert.equal(parts[0].type, "tabs");
    if (parts[0].type !== "tabs") return;
    assert.deepEqual(
        parts[0].sections.map((section) => section.title),
        ["标签A", "标签B"]
    );
});

test("parseChatBody 与 buildChatHtml 生成聊天记录", () => {
    const entries = parseChatBody("me: 你好\nleft: 你好呀\nsystem: 系统提示");
    assert.deepEqual(entries, [
        { type: "msg", name: "me", body: "你好" },
        { type: "msg", name: "left", body: "你好呀" },
        { type: "msg", name: "system", body: "系统提示" },
    ]);
    const html = buildChatHtml(
        `title="第 1 期"`,
        entries.map((entry) => ({ ...entry, html: `<span>${entry.body}</span>` }))
    );
    assert.match(html, /class="chat-thread/);
    assert.match(html, /第 1 期/);
    assert.match(html, /你好呀/);
});

test("renderMathInHtml 把行内与块级公式转成 data-latex 容器", () => {
    const html = renderMathInHtml("行内 $E=mc^2$ 与块 $$a+b$$");
    assert.match(html, /class="math-inline"[^>]*data-latex="E=mc\^2"/);
    assert.match(html, /class="math-block"[^>]*data-latex="a\+b"/);
});

test("hasUnrenderedShortcodes 能识别残留的块级短代码", () => {
    assert.equal(hasUnrenderedShortcodes(":::tabs\n== A\nx\n:::"), true);
    assert.equal(hasUnrenderedShortcodes("{linkcard url=\"https://a.com\" title=\"A\"}"), true);
    assert.equal(hasUnrenderedShortcodes("普通正文，没有短代码"), false);
});
