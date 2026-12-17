import test from "node:test";
import assert from "node:assert/strict";
import { eligible, targets, type Word } from "./index.ts";
import { load, weights, type Ranked, type Compound } from "./rank.ts";
import {
  catalog,
  grade,
  learner,
  retrieve,
  weakness,
} from "../src/lib/retrieve.ts";

const r = load<Ranked>("ranking-0.75-01");
const known = new Set(r.map((c) => c.id));
const pool = load<Compound[]>("pool");
const cat = catalog(r, pool);
const opt = {
  grade: 6,
  session: 1,
  mode: "mixed" as const,
  budget: 10,
  history: true,
  revisit: false,
  pair: true,
  scarceFirst: true,
};
const now = new Date("2026-01-02T09:00:00Z");
const before = new Date("2026-01-01T09:00:00Z");

test("the exercise filter preserves the full exposure index", () => {
  const words = load<Word[]>("words");
  const food = words.find((w) => w.word === "食べ物")!;
  assert.deepEqual(food.positions, [0, 2]);
  assert.deepEqual(food.chars, ["食", "物"]);
  assert.ok(pool.some((w) => w.word === food.word));
  assert.equal(eligible("彼女", known), false);
  const she = words.find((w) => w.word === "彼女")!;
  assert.deepEqual(she.positions, [1]);
  assert.deepEqual(she.ranks, [100, 101]);
  assert.ok(
    r.find((c) => c.id === "女")!.drivers.some((d) => d.word === "彼女"),
  );
  assert.deepEqual(words.find((w) => w.word === "学校")!.ranks, [563, 457]);
  const tied = weights(
    [
      she,
      { ...food, ranks: [100, 0] },
      { ...food, word: "学校", ranks: [200, 0] },
    ],
    0,
    1,
  );
  assert.equal(tied.get("彼女"), tied.get("食べ物"));
  assert.equal(tied.get("彼女")!, 2 * tied.get("学校")!);
});
for (const early of [true, false]) {
  test(
    "partial word recall matches independent reviews, early=" + early,
    () => {
      const a = learner(),
        b = learner();
      const ids = targets("学校");
      for (const user of [a, b]) {
        for (const id of ids) grade(user, 0, before, "", [id], [true]);
        if (early) user.cards.get("校")!.due = new Date("2026-01-12T09:00:00Z");
      }
      const old = a.cards.get("校")!;
      const plan = retrieve(cat, a, now, { ...opt, budget: 0 });
      assert.equal(plan.counts.words, early ? 0 : 1);
      grade(a, 1, now, "学校", ids, [true, false]);
      for (const id of ids) grade(b, 1, now, "", [id], [id === "学"]);
      assert.deepEqual(a.cards, b.cards);
      assert.equal(a.cards.get("校")!.reps, old.reps + 1);
      assert.equal(a.history.length, 1);
      assert.deepEqual(a.history[0].answers, [true, false]);
      assert.equal(
        weakness(cat, a).reduce((sum, s) => sum + s.forgot, 0),
        1,
      );
    },
  );
}
test("compound-only stops on a fresh account, mixed introduces singles", () => {
  const user = learner();
  assert.equal(
    retrieve(cat, user, now, { ...opt, mode: "compound" }).counts.targets,
    0,
  );
  assert.equal(retrieve(cat, user, now, opt).counts.new, 10);
});
test("compound session can introduce a single compatible character", () => {
  const user = learner();
  const school = pool.find((w) => w.word === "学校")!;
  grade(user, -1, before, "", ["校"], [true]);
  const index = catalog(r, [school]);
  const plan = retrieve(index, user, now, {
    ...opt,
    mode: "compound",
    budget: 2,
    grade: 1,
    session: 0,
  });
  assert.equal(plan.counts.new, 1);
  assert.equal(plan.exercises[0].word, "学校");
});
test("first-session revision selects only the designated lower grades", () => {
  const rows = [1, 2, 3, 4, 5, 6].flatMap((grade) => [
    { id: String(grade), grade, band: 1 },
    { id: grade + "b", grade, band: 2 },
  ]);
  const index = catalog(
    rows.sort((a, b) => a.band - b.band),
    [],
  );
  const expected = [[], [1], [2], [3], [3, 4], [4, 5]];
  const revision = (plan: ReturnType<typeof retrieve>) => [
    ...new Set(
      Object.entries(plan.selected)
        .filter(([, origin]) => origin === "revision")
        .map(([id]) => Number(id[0])),
    ),
  ];
  for (const [i, grades] of expected.entries()) {
    const options = {
      ...opt,
      grade: i + 1,
      budget: 4,
      session: 0,
      revisit: true,
    };
    const plan = retrieve(index, learner(), now, options);
    assert.deepEqual(revision(plan), grades);
    for (const id of Object.keys(plan.selected)) {
      const grade = Number(id[0]);
      assert.ok(grade >= options.grade || grades.includes(grade));
    }
    assert.deepEqual(
      revision(retrieve(index, learner(), now, { ...options, session: 1 })),
      [],
    );
    assert.deepEqual(
      revision(retrieve(index, learner(), now, { ...options, revisit: false })),
      [],
    );
  }
});
test("compound substitution uses the same first-session revision grades", () => {
  const rows = [
    { id: "学", grade: 1, band: 1 },
    { id: "種", grade: 4, band: 1 },
    { id: "舎", grade: 5, band: 1 },
    { id: "校", grade: 1, band: 4 },
    { id: "権", grade: 6, band: 4 },
  ];
  const words = ["学校", "校舎"].map((word, i) => ({
    word,
    chars: [...word],
    frequency: i + 1,
    geometric: 2 - i,
    reading: "",
    meaning: "",
  }));
  const user = learner();
  grade(user, -1, before, "", ["校"], [true]);
  // Make the excluded word tempting for a revision slot and a forward slot.
  for (const band of [1, 4]) {
    rows[0].band = band;
    const plan = retrieve(catalog(rows, words), user, now, {
      ...opt,
      budget: 2,
      session: 0,
      revisit: true,
    });
    assert.equal(plan.exercises[0].word, "校舎");
    assert.equal(plan.selected["舎"], "revision");
    assert.equal(plan.selected["権"], "forward");
    assert.equal(plan.counts.new, 2);
    assert.equal(plan.counts.reviews, 1);
  }
});
test("compound leftovers stay due and mixed mode covers them exactly once", () => {
  const user = learner();
  const introduced = new Date("2025-12-29T09:00:00Z");
  for (const c of r.slice(0, 250)) {
    grade(user, 0, introduced, "", [c.id], [true]);
    grade(user, 0, new Date(+introduced + 600000), "", [c.id], [true]);
  }
  for (const mode of ["compound", "mixed", "individual"] as const) {
    const plan = retrieve(cat, user, now, { ...opt, mode });
    const ids = plan.exercises.flatMap((e) => e.ids);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(plan.counts.new <= 10);
    assert.equal(plan.counts.early, 0);
    assert.equal(plan.counts.reviews + plan.remaining.length, 250);
    assert.ok(
      plan.exercises.every(
        (e) => e.ids.filter((c) => !user.cards.has(c)).length <= 1,
      ),
    );
    assert.equal(plan.remaining.length > 0, mode === "compound");
    if (mode === "compound") assert.ok(plan.exercises.every((e) => e.word));
    if (mode === "individual") assert.equal(plan.counts.words, 0);
  }
});
test("weakness moves new slots until recovery, excluding immediate retries", () => {
  const user = learner();
  for (const c of r.slice(0, 5)) {
    grade(user, 0, before, "", [c.id], [false]);
    grade(user, 0, before, "", [c.id], [false]);
  }
  assert.equal(retrieve(cat, user, now, opt).weak, undefined);
  for (const c of r.slice(0, 5)) grade(user, 1, now, "", [c.id], [false]);
  const plan = retrieve(cat, user, now, opt);
  assert.equal(
    Object.values(plan.selected).filter((origin) => origin === "weak").length,
    4,
  );
  for (const c of r.slice(0, 5))
    grade(user, 2, new Date("2026-01-03"), "", [c.id], [true]);
  assert.equal(retrieve(cat, user, now, opt).weak, undefined);
});
