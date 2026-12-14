import assert from "node:assert/strict";
import test from "node:test";

import { findLyricIndex, parseLrc } from "../src/lib/lyrics.ts";

test("解析标准 LRC（[mm:ss.xx]）", () => {
    const lyrics = parseLrc("[00:12.34]第一行\n[00:15.00]第二行");
    assert.deepEqual(lyrics, [
        { time: 12.34, text: "第一行" },
        { time: 15, text: "第二行" },
    ]);
});

test("兼容 [mm:ss:xx] 与 [mm:ss] 两种写法", () => {
    const lyrics = parseLrc("[01:02:50]冒号毫秒\n[01:30]无毫秒");
    assert.equal(lyrics[0].time, 62.5);
    assert.equal(lyrics[1].time, 90);
});

test("同一行多个时间戳会展开成多行，并按时间排序", () => {
    const lyrics = parseLrc("[00:20.00][00:10.00]重复副歌");
    assert.equal(lyrics.length, 2);
    assert.deepEqual(
        lyrics.map((l) => l.time),
        [10, 20]
    );
});

test("时间戳后缀的额外字符（如 -1）不影响解析", () => {
    const lyrics = parseLrc("[00:00.00-1] 作曲 : Shirfine");
    assert.deepEqual(lyrics, [{ time: 0, text: "作曲 : Shirfine" }]);
});

test("没有时间戳 / 空内容 / 空文本都返回空数组", () => {
    assert.deepEqual(parseLrc(""), []);
    assert.deepEqual(parseLrc("这是一段没有时间戳的文本"), []);
    assert.deepEqual(parseLrc("[00:01.00]   "), []);
});

test("findLyricIndex 返回当前时间对应的最后一行", () => {
    const lyrics = [
        { time: 0, text: "a" },
        { time: 5, text: "b" },
        { time: 10, text: "c" },
    ];
    assert.equal(findLyricIndex(lyrics, -1), -1);
    assert.equal(findLyricIndex(lyrics, 0), 0);
    assert.equal(findLyricIndex(lyrics, 4.9), 0);
    assert.equal(findLyricIndex(lyrics, 5), 1);
    assert.equal(findLyricIndex(lyrics, 99), 2);
    assert.equal(findLyricIndex([], 5), -1);
});
