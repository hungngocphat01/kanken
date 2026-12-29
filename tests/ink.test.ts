import { test } from "node:test";
import assert from "node:assert/strict";
import {
  appendInkSample,
  drawStroke,
  smoothCenterline,
  smoothTips,
} from "../src/lib/ink.ts";
import type { Stroke } from "../src/lib/ink.ts";
import { takeInkUndo, type InkHistory } from "../src/lib/ink-history.ts";

function stroke(...xy: [number, number][]): Stroke["points"] {
  return xy.map(([x, y], i) => [x, y, 0.5, i * 8]);
}

test("first undo groups one second from the last lift across cells, then undoes singly", () => {
  const history: InkHistory = {
    lifts: [
      { cell: 1, at: 1900 },
      { cell: 0, at: 2199 },
      { cell: 1, at: 2200 },
      { cell: 0, at: 3100 },
      { cell: 0, at: 3200 },
    ],
    groupNext: true,
  };
  assert.deepEqual(takeInkUndo(history), new Map([[0, 2], [1, 1]]));
  assert.deepEqual(takeInkUndo(history), new Map([[0, 1]]));
  assert.deepEqual(takeInkUndo(history), new Map([[1, 1]]));
  assert.equal(history.lifts.length, 0);
});

test("undo during reveal stays inside its writable cell", () => {
  const other = { cell: 1, at: 10000 };
  const history: InkHistory = {
    lifts: [{ cell: 0, at: 900 }, { cell: 0, at: 1200 }, other],
    groupNext: true,
  };
  assert.deepEqual(takeInkUndo(history, 0), new Map([[0, 2]]));
  assert.deepEqual(history.lifts, [other]);
});

test("pen lift carries contact pressure forward and skips stationary releases", () => {
  const ink: Stroke = { points: [], pen: true, tool: "pen" };
  appendInkSample(ink, [0, 0, 0.32, 0]);
  appendInkSample(ink, [20, 0, 0.08, 8]);
  appendInkSample(ink, [22, 0, 0, 16]);
  appendInkSample(ink, [25, 0, 0, 24], true);
  appendInkSample(ink, [25.1, 0, 0.5, 25], true);
  assert.deepEqual(ink.points, [
    [0, 0, 0.32, 0],
    [20, 0, 0.08, 8],
    [22, 0, 0.08, 16],
    [25, 0, 0.08, 24],
  ]);
});

test("a tap still leaves a sample without hardware pressure", () => {
  const ink: Stroke = { points: [], pen: true, tool: "brush" };
  appendInkSample(ink, [10, 10, 0, 0]);
  appendInkSample(ink, [10, 10, 0, 8], true);
  assert.deepEqual(ink.points, [[10, 10, 0.5, 0]]);
});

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

test("maximum smoothing keeps a short lift wobble from reversing the tip", () => {
  const raw = stroke(
    [0, 0],
    [25, 0],
    [45, 0],
    [65, 0],
    [69, 1],
    [67, 1],
    [68, 0],
  );
  const smoothed = smoothTips(raw, 100, true);
  assert.deepEqual(smoothed.slice(0, 4), raw.slice(0, 4));
  assert.deepEqual(
    smoothed.slice(4).map(([x, y]) => [x, y]),
    [
      [69, 0],
      [69, 0],
      [69, 0],
    ],
  );
});

test("ink pen renders the same path and width under varying pressure", () => {
  const fixed = stroke([1, 1], [8, 3], [24, 2], [50, 0], [60, 0]);
  const varied: Stroke["points"] = fixed.map(([x, y, , at], i) => [
    x,
    y,
    i % 2 ? 0.95 : 0.08,
    at,
  ]);
  function render(points: Stroke["points"]) {
    const commands: number[][] = [];
    const context = {
      beginPath() {},
      moveTo: (...point: number[]) => commands.push(point),
      lineTo: (...point: number[]) => commands.push(point),
      quadraticCurveTo: (...point: number[]) => commands.push(point),
      lineWidth: 0,
      stroke() {
        commands.push([this.lineWidth]);
      },
    };
    drawStroke(
      context as unknown as CanvasRenderingContext2D,
      {
        pen: true,
        tool: "pen",
        points,
      },
      100,
      10,
      true,
    );
    return commands;
  }
  const commands = render(fixed);
  assert.deepEqual(commands, render(varied));
  assert.deepEqual(commands.at(-1), [10]);
});

test("smoothCenterline dampens mid-stroke jitter while keeping corners and endpoints anchored", () => {
  const jittery = stroke(
    [0, 0],
    [10, 3],
    [20, -3],
    [30, 3],
    [40, -3],
    [50, 0],
  );
  const smooth = smoothCenterline(jittery, 80);
  assert.deepEqual(smooth[0].slice(0, 2), [0, 0]);
  assert.deepEqual(smooth.at(-1)!.slice(0, 2), [50, 0]);
  assert.ok(Math.abs(smooth[2][1]) < 1.2);
  assert.ok(Math.abs(smooth[3][1]) < 1.2);
  assert.equal(smoothCenterline(jittery, 0), jittery);

  const corner = stroke([0, 0], [30, 0], [60, 0], [60, 30], [60, 60]);
  const smoothedCorner = smoothCenterline(corner, 100);
  assert.deepEqual(smoothedCorner[2].slice(0, 2), [60, 0]);

  // Dense 1-unit micro-jitter spikes along a straight line must smooth out
  // rather than locking in place as fake sharp corners.
  const microSpike = stroke(
    [0, 0],
    [4, 0],
    [8, 0],
    [10, 0],
    [11, 2.2],
    [12, 0],
    [16, 0],
    [20, 0],
  );
  const cleaned = smoothCenterline(microSpike, 80);
  assert.ok(Math.max(...cleaned.map((p) => Math.abs(p[1]))) < 1.1);
});
