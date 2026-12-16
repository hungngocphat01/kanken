import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  makeIndex,
  begin,
  plan,
  restore,
  submit,
  reopen,
  type Progress,
} from "../src/lib/study.ts";
const index = makeIndex(
  JSON.parse(readFileSync("static/catalog.json", "utf8")),
);
const initial: Progress = {
  settings: { grade: 6, budget: 5, revisit: true, mode: "mixed" },
  queue: [],
  events: [],
  session: -1,
};
const now = new Date(2026, 11, 16, 10);
test("resume only ungraded prompts and spend the daily budget once", () => {
  let p = begin(initial, plan(index, initial, now).exercises);
  assert.equal(p.queue.length, 5);
  const first = p.queue[0].ids[0];
  p = JSON.parse(JSON.stringify(submit(p, [false], now)));
  assert.equal(p.queue.length, 4);
  assert.equal(restore(p).cards.get(first)?.reps, 1);
  while (p.queue.length) p = submit(p, [true], now);
  const later = plan(index, p, new Date(+now + 120000));
  assert.equal(later.counts.new, 0);
  assert.ok(later.exercises.some((e) => e.ids.includes(first)));
  assert.equal(plan(index, p, new Date(2026, 11, 17)).counts.new, 5);
});
test("compound answers survive local replay separately", () => {
  const p = begin(initial, [{ word: "学校", ids: ["学", "校"] }]);
  assert.throws(() => submit(p, [true], now));
  assert.equal(restore(p).cards.size, 0);
  const user = restore(
    JSON.parse(JSON.stringify(submit(p, [true, false], now))),
  );
  assert.ok(user.cards.get("学")!.due > user.cards.get("校")!.due);
  assert.deepEqual(user.history[0].answers, [true, false]);
});

test("replacing a rating keeps the original queue and only one review per target", () => {
  const p = begin(initial, [
    { word: "学校", ids: ["学", "校"] },
    { word: "", ids: ["人"] },
  ]);
  const undone = reopen(submit(p, [true, false], now));
  assert.deepEqual(undone, p);
  const user = restore(submit(undone, [true, true], now));
  assert.equal(user.history.length, 1);
  assert.equal(user.cards.get("校")!.reps, 1);
  assert.deepEqual(user.history[0].answers, [true, true]);
});
