import { load, type Ranked, type Compound } from "./rank.ts";
import { catalog, grade, learner, retrieve, type Mode } from "../src/lib/retrieve.ts";
import { save } from "./index.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  begin,
  makeIndex,
  nextLearning,
  plan as planSession,
  restore,
  resumeLearning,
  sessionCounts,
  submit,
  type Progress,
} from "../src/lib/study.ts";
import { State } from "ts-fsrs";

const ranked = load<Ranked>("ranking-0.75-01");
const pool = load<Compound[]>("pool");
const date = (day: number) => new Date(Date.UTC(2026, 0, day + 1, 9));
const cat = catalog(ranked, pool);
const opt = {
  grade: 6,
  revisit: true,
  budget: 10,
  mode: "mixed" as Mode,
  session: 0,
  history: true,
  pair: true,
  scarceFirst: true,
};
const results = [];
for (const limit of [10000, 30000, Infinity]) {
  const index = catalog(ranked, pool, limit);
  const user = learner();
  for (const c of ranked.slice(0, 250)) {
    grade(user, -1, date(-3), "", [c.id], [true]);
    grade(user, -1, new Date(+date(-3) + 600000), "", [c.id], [true]);
  }
  for (const mode of ["individual", "compound", "mixed"] as const) {
    const plan = retrieve(index, user, date(0), { ...opt, mode });
    const baseline = retrieve(index, user, date(0), {
      ...opt,
      mode,
      scarceFirst: false,
    });
    results.push({
      baselineLeft: baseline.remaining.length,
      limit: String(limit),
      groups: index.groups,
      mode,
      ...plan.counts,
      left: plan.remaining.length,
      isolated: plan.noDuePartner.length,
    });
    save("sample-" + limit + "-" + mode, plan);
  }
}
console.table(results);
const runs = [];
for (const profile of ["stable", "weak", "recovery"]) {
  for (const [history, pair] of [
    [true, true],
    [true, false],
    [false, true],
  ]) {
    const user = learner();
    const trace: ReturnType<typeof retrieve>[] = [];
    for (let session = 0; session < 30; session++) {
      const now = date(session);
      const plan = retrieve(cat, user, now, { ...opt, session, history, pair });
      const struggling =
        profile === "weak" || (profile === "recovery" && session < 14);
      for (const ex of plan.exercises) {
        const answers = ex.ids.map(
          (id) =>
            !(struggling && cat.bands.get(id) === 1 && user.cards.has(id)),
        );
        grade(user, session, now, ex.word, ex.ids, answers);
      }
      trace.push(plan);
    }
    const weakSlots = trace.map(
      (p) => Object.values(p.selected).filter((x) => x === "weak").length,
    );
    const total = (key: keyof (typeof trace)[number]["counts"]) =>
      trace.reduce((sum, p) => sum + p.counts[key], 0);
    runs.push({
      profile,
      history,
      pair,
      words: total("words"),
      repeats: total("repeats"),
      new: total("new"),
      reviews: total("reviews"),
      weak: weakSlots.reduce((a, b) => a + b),
      daily: weakSlots.join(""),
    });
    save(profile + "-" + history + "-" + pair, {
      trace,
      attempts: user.history,
      reviews: user.reviews,
    });
  }
}
console.table(runs);
save("runs", { results, runs });

// Replay an early target even though the sampler prefers to leave it alone.
const replay = learner();
grade(replay, 0, date(0), "", ["学"], [true]);
grade(replay, 0, date(0), "", ["校"], [true]);
replay.cards.get("校")!.due = date(11);
const prior = [...replay.cards];
grade(replay, 1, date(1), "学校", ["学", "校"], [true, false]);
save("partial", {
  prior,
  leadDays: 10,
  after: [...replay.cards],
  attempts: replay.history,
});

const appIndex = makeIndex(JSON.parse(readFileSync("static/catalog.json", "utf8")));
const live = [];
for (const profile of ["steady", "first misses and lapses"]) {
  let progress: Progress = {
    settings: { grade: 6, revisit: true, budget: 10, mode: "mixed" },
    session: -1,
    queue: [],
    events: [],
  };
  let retries = 0;
  let misses = 0;
  let longestPause = 0;
  let totalWait = 0;
  for (let day = 0; day < 30; day++) {
    let time = date(day);
    progress = begin(progress, planSession(appIndex, progress, time).exercises);
    let turns = 0;
    while (progress.queue.length || nextLearning(progress)) {
      assert.ok(++turns <= 1000, "Session did not converge");
      if (!progress.queue.length) {
        const due = nextLearning(progress)!;
        const wait = Math.max(0, +due - +time);
        longestPause = Math.max(longestPause, wait);
        totalWait += wait;
        time = new Date(+time + wait);
        progress = resumeLearning(progress, time);
      }
      const task = progress.queue[0];
      const { cards } = restore(progress);
      if (task.retry) retries++;
      time = new Date(+time + 30000 * task.ids.length);
      const answers = task.ids.map((id) => {
        const card = cards.get(id);
        const sample = id.codePointAt(0)! + day;
        const forgot = profile !== "steady" &&
          ((!card && sample % 3 === 0) ||
            (card?.state === State.Review && sample % 11 === 0));
        if (forgot) misses++;
        return !forgot;
      });
      progress = resumeLearning(submit(progress, answers, time), time);
    }
    assert.deepEqual(sessionCounts(progress), { new: 0, learning: 0, review: 0 });
    assert.equal(planSession(appIndex, progress, time).today, 10);
  }
  live.push({
    profile,
    sessions: progress.session + 1,
    graduated: restore(progress).graduated.size,
    retries,
    misses,
    averageWaitMinutes: +(totalWait / 60000 / 30).toFixed(1),
    longestPauseMinutes: longestPause / 60000,
  });
}
console.table(live);
