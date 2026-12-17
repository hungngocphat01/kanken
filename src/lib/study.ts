import {
  catalog,
  grade,
  isLearning,
  learner,
  retrieve,
  type Compound,
  type Mode,
} from "./retrieve.ts";
import { State } from "ts-fsrs";
export type Entry = {
  id: string;
  hv: string;
  grade: number;
  band: number;
  on: string;
  kun: string;
  meaning: string;
  example: string;
  translation: string;
  reading: string;
};
export function makeIndex(data: { chars: Entry[]; words: Compound[] }) {
  return {
    pool: catalog(data.chars, data.words),
    chars: new Map(data.chars.map((c) => [c.id, c])),
    words: new Map(data.words.map((w) => [w.word, w])),
  };
}
export type Index = ReturnType<typeof makeIndex>;
export type Settings = {
  grade: number;
  budget: number;
  revisit: boolean;
  mode: Mode;
};
export type Task = { ids: string[]; word: string; retry?: true };
export type Answer = boolean | "bury" | "mastered";
type Result = Task & { session: number; at: number; answers: Answer[] };
export type Progress = {
  settings: Settings;
  extra?: { day: number; count: number };
  partial?: Answer[];
  practicing?: boolean;
  queue: Task[];
  events: Result[];
  session: number;
};
export function restore(p: Progress) {
  const user = learner();
  const graduated = new Map<string, number>();
  for (const e of p.events) {
    const ids: string[] = [];
    const answers: boolean[] = [];
    e.ids.forEach((id, i) => {
      const answer = e.answers[i];
      if (answer === "bury") {
        user.deferred.add(id);
        return;
      }
      user.deferred.delete(id);
      if (answer === "mastered") {
        user.mastered.add(id);
        user.cards.delete(id);
        return;
      }
      ids.push(id);
      answers.push(answer);
    });
    if (ids.length) {
      const learning = ids.filter((id) => {
        const state = user.cards.get(id)?.state;
        return state === undefined || state === State.Learning;
      });
      grade(
        user,
        e.session,
        new Date(e.at),
        ids.length === e.ids.length ? e.word : "",
        ids,
        answers,
      );
      for (const id of learning) {
        if (user.cards.get(id)!.state === State.Review) graduated.set(id, e.at);
      }
    }
  }
  return { ...user, graduated };
}

function midnight(now: Date) {
  return new Date(now).setHours(0, 0, 0, 0);
}

function pendingLearning(p: Progress, user = restore(p)) {
  const rated = new Set(
    user.reviews.filter((r) => r.session === p.session).map((r) => r.id),
  );
  const queued = new Set(p.queue.flatMap((task) => task.ids));
  return [...user.cards]
    .filter(
      ([id, card]) =>
        rated.has(id) &&
        !queued.has(id) &&
        !user.deferred.has(id) &&
        isLearning(card),
    )
    .sort((a, b) => +a[1].due - +b[1].due);
}

export function nextLearning(p: Progress) {
  return pendingLearning(p)[0]?.[1].due ?? null;
}

export function sessionCounts(p: Progress) {
  const user = restore(p);
  const waiting = pendingLearning(p, user);
  const counts = { new: 0, learning: waiting.length, review: 0 };
  for (const id of new Set(p.queue.flatMap((task) => task.ids))) {
    const card = user.cards.get(id);
    if (!card) counts.new++;
    else if (isLearning(card)) counts.learning++;
    else counts.review++;
  }
  return counts;
}

export function resumeLearning(p: Progress, now: Date): Progress {
  if (p.partial?.length || p.practicing || p.queue[0]?.retry) return p;
  const next = pendingLearning(p)[0];
  if (!next || next[1].due > now) return p;
  return { ...p, queue: [{ ids: [next[0]], word: "", retry: true }, ...p.queue] };
}

export function graduatedToday(p: Progress, now: Date, user = restore(p)) {
  const start = midnight(now);
  return [...user.graduated]
    .filter(([, at]) => at >= start && at <= +now)
    .map(([id]) => id);
}
function allowance(p: Progress, start: number) {
  const seen = new Set<string>();
  let today = 0;
  for (const e of p.events)
    e.ids.forEach((id, i) => {
      if (typeof e.answers[i] !== "boolean") return;
      if (!seen.has(id) && e.at >= start) today++;
      seen.add(id);
    });
  return { today, extra: p.extra?.day === start ? p.extra.count : 0 };
}
export function addExtra(p: Progress, count: number, now: Date): Progress {
  if (!Number.isSafeInteger(count) || count <= 0)
    throw Error("Invalid extra count");
  const day = midnight(now);
  const { today, extra } = allowance(p, day);
  // If the learner lowered their daily limit, still grant all requested slots.
  return {
    ...p,
    extra: { day, count: count + Math.max(extra, today - p.settings.budget) },
  };
}
export function plan(index: Index, p: Progress, now: Date) {
  const user = restore(p);
  const start = midnight(now);
  const { today, extra } = allowance(p, start);
  const budget = Math.max(0, p.settings.budget + extra - today);
  const next = retrieve(index.pool, user, now, {
    ...p.settings,
    budget,
    session: p.session + 1,
    history: true,
    pair: true,
    scarceFirst: true,
  });
  const future = [...user.cards.values()]
    .map((c) => +c.due)
    .filter((t) => t > +now);
  return {
    ...next,
    today,
    extra,
    learning: [...user.cards.values()].filter(isLearning).length,
    graduated: graduatedToday(p, now, user),
    nextLearning: pendingLearning(p, user)[0]?.[1].due ?? null,
    upcoming: future.length ? new Date(Math.min(...future)) : null,
  };
}
export function begin(p: Progress, tasks: Task[]): Progress {
  if (p.queue.length || !tasks.length) throw Error("Invalid session");
  return {
    ...p,
    session: p.session + 1,
    queue: tasks.map(({ ids, word }) => ({ ids, word })),
  };
}
export function submit(p: Progress, answers: Answer[], now: Date): Progress {
  const [task, ...queue] = p.queue;
  if (
    !task ||
    task.ids.length !== answers.length ||
    Array.from(answers).some(
      (a) => typeof a !== "boolean" && a !== "bury" && a !== "mastered",
    )
  )
    throw Error("Incomplete attempt");
  const { partial, practicing, ...progress } = p;
  return {
    ...progress,
    queue,
    events: [...p.events, { ...task, answers, at: +now, session: p.session }],
  };
}

export function reopen(p: Progress): Progress {
  const previous = p.events.at(-1);
  if (!previous || previous.session !== p.session)
    throw Error("No previous exercise");
  const { ids, word, retry } = previous;
  const queue = p.queue[0]?.retry ? p.queue.slice(1) : p.queue;
  return {
    ...p,
    ...(ids.length > 1 ? { partial: previous.answers.slice(0, -1) } : {}),
    events: p.events.slice(0, -1),
    queue: [{ ids, word, ...(retry ? { retry } : {}) }, ...queue],
  };
}
