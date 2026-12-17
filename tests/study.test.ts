import { locales, timeLeft } from "../src/lib/i18n/index.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  makeIndex,
  addExtra,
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
  const reduced = { ...p, settings: { ...p.settings, budget: 0 } };
  assert.equal(plan(index, addExtra(reduced, 2, now), now).counts.new, 2);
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
  assert.deepEqual(undone, { ...p, partial: [true] });
  const user = restore(submit(undone, [true, true], now));
  assert.equal(user.history.length, 1);
  assert.equal(user.cards.get("校")!.reps, 1);
  assert.deepEqual(user.history[0].answers, [true, true]);
});

test("bury defers one new character to the next session without charging a slot", () => {
  const q = begin(initial, plan(index, initial, now).exercises);
  const id = q.queue[0].ids[0];
  let p = submit(q, ["bury"], now);
  assert.ok(!p.queue.some((e) => e.ids.includes(id)));
  while (p.queue.length) p = submit(p, [true], now);
  const next = plan(index, p, now);
  assert.equal(next.today, 4);
  assert.deepEqual(
    next.exercises.map((e) => e.ids),
    [[id]],
  );
  assert.ok(!restore(p).cards.has(id));
});
test("mastered characters stay out of new cards, due dates and compounds", () => {
  const task = { ids: ["学", "校"], word: "学校" };
  const p = submit(begin(initial, [task]), ["mastered", true], now);
  const user = restore(p);
  assert.equal(user.cards.size, 1);
  assert.ok(user.cards.has("校"));
  const later = new Date(+now + 86400000);
  const all = plan(
    index,
    { ...p, settings: { ...p.settings, budget: 1026 } },
    later,
  );
  assert.ok(!all.exercises.some((e) => e.ids.includes("学")));
  const rated = submit(
    begin(initial, [{ ids: ["学"], word: "" }]),
    [true],
    now,
  );
  const stopped = submit(
    begin(rated, [{ ids: ["学"], word: "" }]),
    ["mastered"],
    later,
  );
  assert.equal(plan(index, stopped, later).upcoming, null);
  assert.ok(!restore(reopen(stopped)).mastered.has("学"));
});
test("today-only increases add up, expire at local midnight and leave the base setting intact", () => {
  const p = addExtra(addExtra(initial, 3, now), 4, now);
  assert.equal(plan(index, p, now).counts.new, 12);
  assert.equal(plan(index, p, new Date(2026, 11, 17, 0, 0)).counts.new, 5);
  assert.throws(() => addExtra(initial, -1, now));
  assert.equal(
    timeLeft(new Date(+now + 90 * 60000), now, locales.vi.messages),
    "1 giờ 30 phút",
  );
  assert.equal(
    timeLeft(new Date(+now + 180000), now, locales.vi.messages),
    "3 phút",
  );
  assert.equal(
    timeLeft(new Date(+now + 86400000), now, locales.vi.messages),
    "24 giờ",
  );
});
