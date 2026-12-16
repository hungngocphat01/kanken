import {
  catalog,
  grade,
  learner,
  retrieve,
  type Compound,
  type Mode,
} from "./retrieve.ts";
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
export type Task = { ids: string[]; word: string };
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
export const profileKey = (id: number) => "kanken.v1." + id;
export function restore(p: Progress) {
  const user = learner();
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
    if (ids.length)
      grade(
        user,
        e.session,
        new Date(e.at),
        ids.length === e.ids.length ? e.word : "",
        ids,
        answers,
      );
  }
  return user;
}

function midnight(now: Date) {
  return new Date(now).setHours(0, 0, 0, 0);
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
export function timeLeft(due: Date, now: Date) {
  const minutes = Math.ceil((+due - +now) / 60000);
  if (minutes <= 0) return "Đến hạn";
  const hours = Math.floor(minutes / 60);
  return [hours && hours + " giờ", minutes % 60 && (minutes % 60) + " phút"]
    .filter(Boolean)
    .join(" ");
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
  const { ids, word } = previous;
  return {
    ...p,
    ...(ids.length > 1 ? { partial: previous.answers.slice(0, -1) } : {}),
    events: p.events.slice(0, -1),
    queue: [{ ids, word }, ...p.queue],
  };
}
