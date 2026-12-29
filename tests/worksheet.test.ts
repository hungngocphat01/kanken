import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeIndex } from "../src/lib/study.ts";
import {
  buildNotebookGrid,
  drawPracticeItem,
  searchPracticeItems,
  worksheetOptions,
} from "../src/lib/worksheet.ts";

const index = makeIndex(
  JSON.parse(readFileSync("static/catalog.json", "utf8")),
);

test("buildNotebookGrid builds touching 5x2 grid with outer margin for single kanji", () => {
  const grid = buildNotebookGrid("激");
  assert.equal(grid.cols, 5);
  assert.equal(grid.rows, 2);
  assert.equal(grid.cells.length, 10);
  assert.ok(grid.margin > 0);
  assert.equal(grid.viewWidth, 5 * 400 + 2 * grid.margin);
  assert.equal(grid.viewHeight, 2 * 400 + 2 * grid.margin);
  assert.deepEqual(
    grid.cells.map((c) => c.opacity),
    [0.42, 0.23, 0.13, 0.075, 0.045, 0.045, 0, 0, 0, 0],
  );
  assert.equal(grid.cells[0].character, "激");
  assert.equal(grid.cells[0].isKana, false);
  assert.equal(grid.cells[6].character, undefined);
});

test("buildNotebookGrid lays out multi-character words with hiragana cleanly", () => {
  const grid = buildNotebookGrid("食べる");
  assert.equal(grid.cols, 6);
  assert.equal(grid.rows, 2);
  assert.equal(grid.cells.length, 12);
  assert.deepEqual(
    grid.cells.slice(0, 6).map((c) => [c.character, c.isKana, c.wordStart]),
    [
      ["食", false, true],
      ["べ", true, false],
      ["る", true, false],
      ["食", false, true],
      ["べ", true, false],
      ["る", true, false],
    ],
  );
  assert.ok(grid.cells[0].opacity > grid.cells[3].opacity);
  assert.ok(grid.cells[6].opacity > 0);
  assert.equal(grid.cells[9].opacity, 0);
  assert.equal(grid.cells[9].character, undefined);
});

test("worksheetOptions gathers words including hiragana okurigana for a kanji", () => {
  const options = worksheetOptions("食", index);
  assert.equal(options[0].text, "食");
  assert.ok(options.some((o) => o.text === "食べる"));
  assert.ok(options.some((o) => o.text === "食べ物"));
  assert.ok(options.length >= 4);
});

test("drawPracticeItem draws new characters and words excluding the current target", () => {
  const char = drawPracticeItem(index, "食", "char", () => 0);
  assert.ok(char && char.text !== "食");
  const word = drawPracticeItem(index, "学校", "word", () => 0.5);
  assert.ok(word && word.text !== "学校" && [...word.text].length >= 2);
});

test("searchPracticeItems finds Hán Việt, kana, kanji, and custom Japanese text", () => {
  const byHv = searchPracticeItems("hoc", index);
  assert.ok(byHv.some((item) => item.text === "学"));
  const byKana = searchPracticeItems("たべもの", index);
  assert.ok(byKana.some((item) => item.text === "食べ物"));
  const custom = searchPracticeItems("ありがとう", index);
  assert.equal(custom[0].text, "ありがとう");
});

test("buildNotebookGrid scales guide opacity relative to initialOpacity with a visible floor", () => {
  const bright = buildNotebookGrid("激", 0.84);
  assert.equal(bright.cells[0].opacity, 0.84);
  assert.equal(bright.cells[1].opacity, 0.46);
  assert.equal(bright.cells[4].opacity, 0.09);
  assert.equal(bright.cells[5].opacity, 0.09);
  assert.equal(bright.cells[6].opacity, 0);

  const faint = buildNotebookGrid("激", 0.12);
  assert.equal(faint.cells[0].opacity, 0.12);
  assert.ok(faint.cells[1].opacity > 0.045 && faint.cells[1].opacity < 0.12);
  assert.equal(faint.cells[4].opacity, 0.045);
  assert.equal(faint.cells[5].opacity, 0.045);
  assert.equal(faint.cells[6].opacity, 0);
});

test("worksheetOptions shuffle draws a new batch of words for the same kanji", () => {
  const initial = worksheetOptions("学", index);
  const shuffled = worksheetOptions("学", index, {
    shuffle: true,
    exclude: initial.slice(1).map((o) => o.text),
    random: () => 0.25,
  });
  assert.equal(shuffled[0].text, "学");
  const initialWords = new Set(initial.slice(1).map((o) => o.text));
  assert.ok(shuffled.slice(1).some((o) => !initialWords.has(o.text)));
});
