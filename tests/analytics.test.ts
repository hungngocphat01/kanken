import { test } from "node:test";
import assert from "node:assert/strict";
import { studyAnalytics } from "../src/lib/analytics.ts";
import type { Answer, Progress } from "../src/lib/study.ts";

const now = new Date(2026, 11, 17, 12);
const entry = (
  id: string,
  answer: Answer,
  day: number,
  hour: number,
  minute = 0,
) => ({
  ids: [id],
  word: "",
  answers: [answer],
  at: +new Date(2026, 11, day, hour, minute),
  session: day,
});
const progress = (events: Progress["events"]): Progress => ({
  events,
  settings: { budget: 10, grade: 1, mode: "mixed", revisit: false },
  session: 17,
  queue: [],
});

test("analytics separates introductions, graduation and first-attempt recall", () => {
  const log = progress([
    entry("学", true, 1, 10),
    entry("学", true, 1, 10, 10),
    entry("学", false, 17, 9),
    entry("学", true, 17, 9, 10),
    entry("校", true, 17, 10),
    entry("校", true, 17, 10, 10),
    entry("人", "bury", 17, 10, 15),
    entry("文", "mastered", 17, 10, 16),
  ]);
  const weekly = studyAnalytics(log, now, 7);
  assert.equal(weekly.days.length, 7);
  assert.deepEqual(weekly.days.at(-1), {
    date: new Date(2026, 11, 17),
    introduced: 1,
    graduated: 1,
    reviewed: 1,
    remembered: 0,
  });
  const monthly = studyAnalytics(log, now, 30);
  assert.equal(
    monthly.days.reduce((sum, day) => sum + day.introduced, 0),
    2,
  );
  assert.equal(
    monthly.days.reduce((sum, day) => sum + day.graduated, 0),
    2,
  );
});

test("forecast separates already due, later today and future review dates", () => {
  const log = progress([
    entry("学", false, 16, 10),
    entry("人", false, 16, 10, 1),
    entry("人", "mastered", 16, 10, 2),
    entry("文", true, 17, 10),
    entry("文", true, 17, 10, 10),
    entry("校", true, 17, 11, 58),
  ]);
  const { dueNow, forecast } = studyAnalytics(log, now, 7);
  assert.equal(dueNow, 1);
  assert.deepEqual(
    forecast.map(({ count }) => count),
    [1, 0, 1, 0, 0, 0, 0, 0],
  );
});
