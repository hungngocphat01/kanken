import { locales, timeLeft } from "../src/lib/i18n/index.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  makeIndex,
  addExtra,
  begin,
  graduatedToday,
  nextLearning,
  plan,
  restore,
  submit,
  reopen,
  resumeLearning,
  sessionCounts,
  type Progress,
} from "../src/lib/study.ts";
import { progressSchema } from "../src/lib/progress-schema.ts";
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
const minutes = (count: number) => new Date(+now + count * 60000);

test("learning retries stay in the same session and do not spend more new slots", () => {
  const started = begin(initial, [
    { ids: ["学", "校"], word: "学校" },
    { ids: ["人"], word: "" },
  ]);
  const first = submit(started, [false, true], now);
  assert.deepEqual(sessionCounts(started), { new: 3, learning: 0, review: 0 });
  assert.deepEqual(sessionCounts(first), { new: 1, learning: 2, review: 0 });
  assert.equal(+nextLearning(first)!, +minutes(1));
  assert.equal(resumeLearning(first, now), first);
  const retry = resumeLearning(first, minutes(1));
  assert.deepEqual(retry.queue[0], { ids: ["学"], word: "", retry: true });
  assert.deepEqual(reopen(retry).queue, started.queue);
  assert.deepEqual(sessionCounts(retry), sessionCounts(first));
  assert.deepEqual(progressSchema.parse(retry), retry);
  const second = submit(retry, [true], minutes(1));
  const next = resumeLearning(second, minutes(10));
  assert.deepEqual(next.queue[0].ids, ["校"]);
  const afterSchool = submit(next, [true], minutes(10));
  assert.deepEqual(graduatedToday(afterSchool, minutes(10)), ["校"]);
  const last = submit(resumeLearning(afterSchool, minutes(11)), [true], minutes(11));
  assert.deepEqual(graduatedToday(last, minutes(11)), ["校", "学"]);
  assert.deepEqual(graduatedToday(last, new Date(2026, 11, 17)), []);
  assert.equal(nextLearning(last), null);
  assert.deepEqual(sessionCounts(last), { new: 1, learning: 0, review: 0 });
  assert.equal(last.session, started.session);
  assert.equal(plan(index, last, minutes(11)).today, 2);
});

test("a forgotten review can relearn as a singleton in word-only mode", () => {
  const task = { ids: ["学"], word: "" };
  const p = submit(begin(initial, [task]), [true], now);
  const learned = submit(resumeLearning(p, minutes(10)), [true], minutes(10));
  const due = restore(learned).cards.get("学")!.due;
  const later = begin({ ...learned, settings: { ...learned.settings, mode: "compound", budget: 0 } }, [task]);
  assert.deepEqual(sessionCounts(later), { new: 0, learning: 0, review: 1 });
  const lapse = submit(later, [false], due);
  const relearnAt = new Date(+due + 600000);
  assert.equal(+nextLearning(lapse)!, +relearnAt);
  assert.deepEqual(plan(index, lapse, relearnAt).exercises.map((e) => e.ids), [["学"]]);
  const retried = resumeLearning(lapse, relearnAt);
  const finished = submit(retried, [true], relearnAt);
  assert.equal(nextLearning(finished), null);
  assert.deepEqual(sessionCounts(finished), { new: 0, learning: 0, review: 0 });
  assert.deepEqual(graduatedToday(finished, relearnAt), []);
  assert.deepEqual(reopen(finished).queue, retried.queue);
});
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

test("pending learning from an earlier session does not block new cards and resumes when due", () => {
  const started = begin(initial, [{ ids: ["学"], word: "" }]);
  const learning = submit(started, [false], now); // due in 1 minute
  // Reviewed just before midnight (23:59:50), so at 00:00:10 the next day
  // it is still due in 40 seconds while today's 0/5 daily budget is fresh.
  const beforeMidnight = new Date(2026, 11, 16, 23, 59, 50);
  const nextDay = new Date(2026, 11, 17, 0, 0, 10);
  const late = submit(
    begin(initial, [{ ids: ["学"], word: "" }]),
    [false],
    beforeMidnight,
  );
  const planned = plan(index, late, nextDay);
  assert.equal(planned.today, 0);
  assert.equal(planned.counts.new, 5);
  assert.ok(planned.nextLearning && planned.nextLearning > nextDay);
  // Starting today's new cards works immediately while tracking the learning card.
  const fresh = begin(late, planned.exercises);
  assert.equal(sessionCounts(fresh).new, 5);
  assert.equal(sessionCounts(fresh).learning, 1);
  // One minute later, the pending learning card interrupts as the next prompt.
  const dueTime = new Date(+beforeMidnight + 60000);
  const resumed = resumeLearning(fresh, dueTime);
  assert.deepEqual(resumed.queue[0], { ids: ["学"], word: "", retry: true });
  assert.equal(nextLearning(learning)?.getTime(), +minutes(1));
});
