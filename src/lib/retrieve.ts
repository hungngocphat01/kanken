import { createEmptyCard, fsrs, Rating, State, type Card } from "ts-fsrs";
type Ranked = { id: string; grade: number; band: number }[];
export type Compound = {
  word: string;
  chars: string[];
  reading: string;
  meaning: string;
  frequency: number;
  geometric: number;
};

export type Mode = "individual" | "compound" | "mixed";
type Review = {
  session: number;
  id: string;
  remembered: boolean;
  delayed: boolean;
};
type Attempt = {
  session: number;
  word: string;
  targets: string;
  answers: boolean[];
};
export function learner() {
  return {
    mastered: new Set<string>(),
    deferred: new Set<string>(),
    cards: new Map<string, Card>(),
    reviews: [] as Review[],
    history: [] as Attempt[],
  };
}
type Learner = ReturnType<typeof learner>;
const scheduler = fsrs({ enable_fuzz: false });
export function isLearning(card: Card) {
  return card.state === State.Learning || card.state === State.Relearning;
}
export function grade(
  user: Learner,
  session: number,
  time: Date,
  word: string,
  ids: string[],
  answers: boolean[],
) {
  if (
    ids.length !== answers.length ||
    new Set(ids).size !== ids.length ||
    answers.some((a) => typeof a !== "boolean")
  )
    throw Error("Expected one answer per distinct target");
  const changes = ids.map((id, i) => {
    const previous = user.cards.get(id);
    const remembered = answers[i];
    const card = scheduler.next(
      previous ?? createEmptyCard(time),
      time,
      remembered ? Rating.Good : Rating.Again,
    ).card;
    const delayed =
      !!previous &&
      !user.reviews.some((r) => r.id === id && r.session === session);
    return { card, review: { id, remembered, session, delayed } };
  });
  for (const { card, review } of changes) {
    user.cards.set(review.id, card);
    user.reviews.push(review);
  }
  if (word)
    user.history.push({ session, word, targets: ids.join(""), answers });
}

export function catalog(ranked: Ranked, pool: Compound[], limit = 10000) {
  const groups = new Map<string, Compound>();
  for (const w of pool) {
    if (w.frequency > limit) continue;
    const key = w.chars.join("");
    const best = groups.get(key);
    if (!best || best.frequency > w.frequency) groups.set(key, w);
  }
  const byId = new Map<string, Compound[]>();
  for (const w of [...groups.values()].sort(
    (a, b) => b.geometric - a.geometric || a.frequency - b.frequency,
  )) {
    for (const id of w.chars) {
      if (!byId.has(id)) byId.set(id, []);
      byId.get(id)!.push(w);
    }
  }
  return {
    ranked,
    byId,
    bands: new Map(ranked.map((c) => [c.id, c.band])),
    groups: groups.size,
  };
}
type Catalog = ReturnType<typeof catalog>;
type Options = {
  grade: number;
  revisit: boolean;
  budget: number;
  mode: Mode;
  session: number;
  history: boolean;
  pair: boolean;
  scarceFirst: boolean;
};
export function weakness(catalog: Catalog, user: Learner) {
  const seen = new Set<string>();
  const stats = Array.from({ length: 10 }, (_, i) => ({
    band: i + 1,
    n: 0,
    forgot: 0,
    rate: 0,
  }));
  for (const r of user.reviews.slice().reverse()) {
    if (!r.delayed || seen.has(r.id)) continue;
    seen.add(r.id);
    const stat = stats[catalog.bands.get(r.id)! - 1];
    if (stat.n === 20) continue;
    stat.n++;
    if (!r.remembered) stat.forgot++;
    stat.rate = stat.forgot / stat.n;
  }
  return stats;
}
export function revisionGrades(grade: number): number[] {
  switch (grade) {
    case 2:
    case 3:
    case 4:
      return [grade - 1];
    case 5:
      return [3, 4];
    case 6:
      return [4, 5];
    default:
      return [];
  }
}

function introductions(cat: Catalog, user: Learner, opt: Options) {
  const gradeRows = cat.ranked.filter((c) => c.grade === opt.grade);
  const start = gradeRows[Math.floor(gradeRows.length / 2)].band;
  const allowedRevisionGrades = new Set(
    opt.revisit && opt.session === 0 ? revisionGrades(opt.grade) : [],
  );
  const revision = allowedRevisionGrades.size > 0;
  const eligibleGrade = (grade: number) =>
    !revision || grade >= opt.grade || allowedRevisionGrades.has(grade);
  const unseen = cat.ranked.filter(
    (c) =>
      eligibleGrade(c.grade) &&
      !user.cards.has(c.id) &&
      !user.mastered.has(c.id),
  );
  const forward = [
    ...unseen.filter((c) => c.band >= start),
    ...unseen.filter((c) => c.band < start),
  ];
  const stats = weakness(cat, user);
  const weak = stats
    .filter(
      (s) => s.n >= 5 && s.rate >= 0.3 && unseen.some((c) => c.band === s.band),
    )
    .sort((a, b) => b.rate - a.rate)[0]?.band;
  const selected = new Map<string, string>();
  const explore = stats.filter((s) => s.n < 5);
  const rotate = opt.session % Math.max(1, explore.length);
  const order = [...explore.slice(rotate), ...explore.slice(0, rotate)];
  const sample = order.flatMap((s) =>
    unseen.filter(
      (c) =>
        c.band === s.band && (!revision || allowedRevisionGrades.has(c.grade)),
    ),
  );
  const take = (list: Ranked, reason: string) => {
    const row = list.find((c) => !selected.has(c.id));
    if (row) selected.set(row.id, reason);
    return !!row;
  };
  const deferred = unseen.filter((c) => user.deferred.has(c.id));
  for (let i = 0; i < opt.budget; i++) {
    if (take(deferred, "deferred")) continue;
    const slot = opt.session * opt.budget + i;
    const small = opt.budget <= 2;
    const adaptive = small ? slot % 2 === 1 : i >= Math.ceil(opt.budget / 2);
    const exploration = small
      ? slot % 4 === 1
      : i === Math.ceil(opt.budget / 2);
    if (adaptive) {
      if (
        (exploration || revision) &&
        take(sample, revision ? "revision" : "explore")
      )
        continue;
      if (
        weak &&
        take(
          unseen.filter((c) => c.band === weak),
          "weak",
        )
      )
        continue;
      if (small && take(sample, "explore")) continue;
    }
    if (!take(forward, "forward")) break;
  }
  return { selected, start, weak, stats, allowedRevisionGrades, eligibleGrade };
}

export function retrieve(cat: Catalog, user: Learner, now: Date, opt: Options) {
  const { selected, start, weak, stats, allowedRevisionGrades, eligibleGrade } =
    introductions(cat, user, opt);
  const due = [...user.cards]
    .filter(([, card]) => card.due <= now)
    .sort((a, b) => a[1].due.getTime() - b[1].due.getTime())
    .map(([id]) => id);
  const dueSet = new Set(due);
  const recent = new Set(user.history.slice(-30).map((h) => h.targets));
  const used = new Set<string>();
  const exercises: {
    word: string;
    ids: string[];
    reason: string;
    origins: string[];
    repeated: boolean;
    compound?: Compound;
  }[] = [];
  let skipped = 0;
  function add(ids: string[], reason: string, compound?: Compound) {
    const word = compound?.word ?? "";
    ids.forEach((c) => used.add(c));
    exercises.push({
      word,
      ids,
      reason,
      compound,
      origins: ids.map((c) => selected.get(c) ?? "due"),
      repeated: !!word && recent.has(ids.join("")),
    });
  }
  function pick(options: Compound[]) {
    return opt.history
      ? (options.find((w) => !recent.has(w.chars.join(""))) ?? options[0])
      : options[0];
  }
  // Process constrained characters while they still have a due partner.
  const allDue = new Map(
    due.map((id) => [
      id,
      (cat.byId.get(id) ?? []).filter((w) =>
        w.chars.every((c) => dueSet.has(c)),
      ),
    ]),
  );
  const noDuePartner = due.filter((id) => !allDue.get(id)!.length);
  if (opt.mode !== "individual") {
    const order = opt.scarceFirst
      ? [...due].sort((a, b) => allDue.get(a)!.length - allDue.get(b)!.length)
      : due;
    for (const id of order) {
      if (used.has(id)) continue;
      const candidates = allDue.get(id)!;
      const valid = candidates.filter((w) =>
        w.chars.every((c) => !used.has(c)),
      );
      skipped += candidates.length - valid.length;
      const chosen = pick(valid);
      if (chosen) add(chosen.chars, "all due", chosen);
    }
  }
  const unavailable = due.filter((id) => !used.has(id)).length;
  if (opt.mode !== "individual") {
    const grades = new Map(cat.ranked.map((c) => [c.id, c.grade]));
    for (const id of due) {
      if (used.has(id)) continue;
      const replacement = new Map<string, string>();
      const candidates = cat.byId.get(id) ?? [];
      const valid = candidates.filter((w) => {
        if (w.chars.some((c) => used.has(c) || user.mastered.has(c)))
          return false;
        const outside = w.chars.filter((c) => !dueSet.has(c));
        if (outside.length !== 1 || user.cards.has(outside[0])) return false;
        const fresh = outside[0];
        if (selected.has(fresh)) return true;
        const freshGrade = grades.get(fresh)!;
        if (!opt.pair || !eligibleGrade(freshGrade)) return false;
        const slot = [...selected.keys()]
          .reverse()
          .find(
            (c) =>
              !used.has(c) &&
              selected.get(c) !== "deferred" &&
              cat.bands.get(c) === cat.bands.get(fresh) &&
              (selected.get(c) !== "revision" ||
                allowedRevisionGrades.has(freshGrade)),
          );
        if (!slot) return false;
        replacement.set(fresh, slot);
        return true;
      });
      const chosen = pick(valid);
      if (!chosen) continue;
      const fresh = chosen.chars.find((c) => !dueSet.has(c))!;
      const slot = replacement.get(fresh);
      if (slot) {
        selected.set(fresh, selected.get(slot)!);
        selected.delete(slot);
      }
      add(
        chosen.chars,
        slot ? "one new, same band substitution" : "one new",
        chosen,
      );
    }
  }
  if (opt.mode !== "compound") {
    for (const id of [...due, ...selected.keys()]) {
      if (!used.has(id))
        add([id], opt.mode === "mixed" ? "single fallback" : "individual");
    }
  } else {
    for (const id of due) {
      if (!used.has(id) && isLearning(user.cards.get(id)!))
        add([id], "learning retry");
    }
  }
  const introduced = [...used].filter((id) => selected.has(id));
  return {
    start,
    weak,
    stats,
    exercises,
    noDuePartner,
    selected: Object.fromEntries(selected),
    skipped,
    unavailable,
    remaining: due.filter((id) => !used.has(id)),
    counts: {
      exercises: exercises.length,
      new: introduced.length,
      reviews: used.size - introduced.length,
      targets: used.size,
      words: exercises.filter((e) => e.word).length,
      repeats: exercises.filter((e) => e.repeated).length,
      early: [...used].filter((c) => user.cards.has(c) && !dueSet.has(c))
        .length,
    },
  };
}
