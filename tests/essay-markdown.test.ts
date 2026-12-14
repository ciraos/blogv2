import assert from "node:assert/strict";
import test from "node:test";

import { isSafeEssayUrl, parseEssayMarkdown } from "../src/lib/essay-markdown.ts";

/** 只取 token 的 type 序列，方便断言结构 */
const types = (src: string) => parseEssayMarkdown(src).map((t) => t.type);

test("纯文本原样返回，换行保留在 text 里", () => {
    const tokens = parseEssayMarkdown("第一行\n第二行");
    assert.deepEqual(tokens, [{ type: "text", value: "第一行\n第二行" }]);
});

test("识别粗体 / 斜体 / 删除线 / 行内代码", () => {
    assert.deepEqual(types("**粗**"), ["strong"]);
    assert.deepEqual(types("*斜*"), ["em"]);
    assert.deepEqual(types("~~删~~"), ["del"]);
    assert.deepEqual(types("`code`"), ["code"]);

    const strong = parseEssayMarkdown("**粗**")[0];
    assert.equal(strong.type, "strong");
    if (strong.type === "strong") assert.deepEqual(strong.children, [{ type: "text", value: "粗" }]);
});

test("同一段文字里混合多种语法", () => {
    assert.deepEqual(types("看这个 **重点** 和 `npm i`"), ["text", "strong", "text", "code"]);
});

test("链接：安全地址解析成 link，文本内部还能再嵌套粗体", () => {
    const tokens = parseEssayMarkdown("[**加粗**的链接](https://example.com)");
    assert.equal(tokens.length, 1);
    const link = tokens[0];
    assert.equal(link.type, "link");
    if (link.type === "link") {
        assert.equal(link.href, "https://example.com");
        assert.equal(link.children[0].type, "strong");
    }
});

test("图片：安全地址解析成 image，alt 为空也可以", () => {
    const tokens = parseEssayMarkdown("![](/images/a.png)");
    assert.deepEqual(tokens, [{ type: "image", src: "/images/a.png", alt: "" }]);
});

test("危险协议不解析成链接/图片，原样当文本", () => {
    assert.deepEqual(parseEssayMarkdown("[点我](javascript:alert(1))"), [
        { type: "text", value: "[点我](javascript:alert(1))" },
    ]);
    assert.deepEqual(parseEssayMarkdown("![x](data:text/html;base64,aaa)"), [
        { type: "text", value: "![x](data:text/html;base64,aaa)" },
    ]);
});

test("isSafeEssayUrl 只放行 http(s) / 相对路径 / 锚点 / mailto", () => {
    assert.equal(isSafeEssayUrl("https://a.com"), true);
    assert.equal(isSafeEssayUrl("//cdn.a.com/x.png"), true);
    assert.equal(isSafeEssayUrl("/posts/1"), true);
    assert.equal(isSafeEssayUrl("#anchor"), true);
    assert.equal(isSafeEssayUrl("mailto:me@a.com"), true);
    assert.equal(isSafeEssayUrl("javascript:alert(1)"), false);
    assert.equal(isSafeEssayUrl("data:text/html,x"), false);
    assert.equal(isSafeEssayUrl(""), false);
});

test("未闭合的语法保持原样，不会吞掉后面的文字", () => {
    assert.deepEqual(parseEssayMarkdown("**没闭合"), [{ type: "text", value: "**没闭合" }]);
    assert.deepEqual(parseEssayMarkdown("[没闭合("), [{ type: "text", value: "[没闭合(" }]);
});
