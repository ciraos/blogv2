import assert from "node:assert/strict";
import test from "node:test";

import {
    isRenderedHtmlEmpty,
    normalizeRenderedHtml,
    renderMarkdownToHtml,
    resolveContentHtml,
    safeUrlTransform,
} from "../src/lib/article-markdown.ts";
import { hasUnrenderedShortcodes } from "../src/lib/article-shortcodes-render.ts";

test("safeUrlTransform 只放行安全协议 / 相对地址 / 位图 data URI", () => {
    assert.equal(safeUrlTransform("https://example.com/a?b=1"), "https://example.com/a?b=1");
    assert.equal(safeUrlTransform("mailto:a@b.com"), "mailto:a@b.com");
    assert.equal(safeUrlTransform("tel:+8613800000000"), "tel:+8613800000000");
    assert.equal(safeUrlTransform("/posts/hello"), "/posts/hello");
    assert.equal(safeUrlTransform("#section"), "#section");
    assert.equal(safeUrlTransform("data:image/png;base64,AAAA"), "data:image/png;base64,AAAA");
    assert.equal(safeUrlTransform("  "), null);
    assert.equal(safeUrlTransform("javascript:alert(1)"), null);
    assert.equal(safeUrlTransform("data:text/html,<script>alert(1)</script>"), null);
    assert.equal(safeUrlTransform("vbscript:msgbox(1)"), null);
});

test("normalizeRenderedHtml 去掉 wrapper、脚本样式、事件属性与空地址", () => {
    const raw = [
        '<div class="wmde-markdown">',
        '<p onclick="x()">hi</p>',
        "<script>bad()</script>",
        "<!-- comment -->",
        '<a href="">x</a>',
        '<img src="" alt="a">',
        "</div>",
    ].join("");
    const html = normalizeRenderedHtml(raw);
    assert.equal(html, '<p>hi</p><a>x</a><img alt="a">');
    assert.ok(!html.includes("onclick"));
    assert.ok(!html.includes("<script"));
    assert.ok(!html.includes("<!--"));
});

test("isRenderedHtmlEmpty 区分空段落与含媒体/图片的正文", () => {
    assert.equal(isRenderedHtmlEmpty(""), true);
    assert.equal(isRenderedHtmlEmpty("<p>&nbsp; </p>"), true);
    assert.equal(isRenderedHtmlEmpty("<p>正文</p>"), false);
    assert.equal(isRenderedHtmlEmpty('<p><img src="https://example.com/a.png"></p>'), false);
    assert.equal(isRenderedHtmlEmpty("<p><video src=\"x\"></video></p>"), false);
});

test("renderMarkdownToHtml 完成保存时 Markdown→HTML：短代码、tabs、公式与安全过滤", async () => {
    const markdown = [
        "# 标题",
        "",
        `{btn url="https://example.com" text="点我" color=blue style=flat layout=block}`,
        "",
        `{tip theme=info content="提示"}正文{/tip}`,
        "",
        ":::tabs",
        "== 标签A",
        "内容 **A**",
        "== 标签B",
        "内容 B",
        ":::",
        "",
        "行内 $E=mc^2$",
        "",
        "[ok](https://example.com) [bad](javascript:alert(1))",
        "",
        "<script>alert(1)</script>",
    ].join("\n");

    const html = await renderMarkdownToHtml(markdown);
    assert.match(html, /<h1 id="标题">标题<\/h1>/);
    assert.match(html, /class="btn-anzhiyu btn-blue"/);
    assert.match(html, /class="anzhiyu-tip-wrapper"/);
    assert.match(html, /class="tabs"/);
    assert.match(html, /<strong>A<\/strong>/);
    assert.match(html, /data-latex="E=mc\^2"/);
    assert.match(html, /<a href="https:\/\/example\.com">ok<\/a>/);
    assert.ok(!html.includes("javascript:"));
    assert.ok(!html.includes("<script"));
    assert.equal(hasUnrenderedShortcodes(html), false);
});

test("resolveContentHtml 空 md 保留旧 HTML、md 未变复用缓存、md 变化重新渲染", async () => {
    const empty = await resolveContentHtml({
        contentMd: "   ",
        loadedHtml: "<p>旧正文</p>",
        cachedMd: null,
        cachedHtml: "",
    });
    assert.deepEqual(empty, { html: "<p>旧正文</p>", rendered: false });

    const cached = await resolveContentHtml({
        contentMd: "同一段",
        loadedHtml: "<p>旧正文</p>",
        cachedMd: "同一段",
        cachedHtml: "<p>缓存结果</p>",
    });
    assert.deepEqual(cached, { html: "<p>缓存结果</p>", rendered: false });

    const changed = await resolveContentHtml({
        contentMd: "新内容",
        loadedHtml: "<p>旧正文</p>",
        cachedMd: "旧内容",
        cachedHtml: "<p>旧渲染</p>",
    });
    assert.equal(changed.rendered, true);
    assert.match(changed.html, /<p>新内容<\/p>/);
});
