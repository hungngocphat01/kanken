import { test } from "node:test";
import assert from "node:assert/strict";
import { smoothTips } from "../src/lib/ink.ts";
import type { Stroke } from "../src/lib/ink.ts";

function stroke(...xy: [number, number][]): Stroke["points"] {
  return xy.map(([x, y], i) => [x, y, 0.5, i * 8]);
}

test("dampen touchdown and lift slip, leave the middle, pressure and original samples alone", () => {
  const raw = stroke(
    [0, 7],
    [2, 0],
    [20, 0],
    [45, 0],
    [70, 0],
    [73, -8],
    [73, -8],
  );
  const smoothed = smoothTips(raw, 72, true);
  assert.ok(Math.abs(smoothed[0][1]) < 2);
  assert.ok(Math.abs(smoothed.at(-1)![1]) < 3);
  assert.deepEqual(smoothed.slice(1, 5), raw.slice(1, 5));
  assert.deepEqual(raw[0], [0, 7, 0.5, 0]);
  assert.deepEqual(smoothed.at(-1)!.slice(2), [0.5, 48]);
  assert.equal(smoothTips(raw, 0, true), raw);
  assert.deepEqual(smoothTips(raw, 72, false).at(-1), raw.at(-1));
});

test("preserve a dot, a straight stroke, a deliberate hook and a corner", () => {
  for (const raw of [
    stroke([0, 0], [2, 3], [4, 5], [6, 5]),
    stroke([0, 0], [6, 0], [30, 0], [58, 0], [60, 0]),
    stroke([0, 0], [0, 50], [0, 90], [-3, 89], [-6, 88], [-9, 87]),
    stroke([0, 0], [0, 40], [0, 80], [20, 80], [60, 80]),
  ])
    assert.deepEqual(smoothTips(raw, 100, true), raw);
});
