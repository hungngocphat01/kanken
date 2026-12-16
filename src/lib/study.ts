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
type Result = Task & { session: number; at: number; answers: boolean[] };
export type Progress = {
  settings: Settings;
  queue: Task[];
  events: Result[];
  session: number;
};
export const profileKey = (id: number) => "kanken.v1." + id;
export function restore(p: Progress) {
  const user = learner();
  for (const e of p.events)
    grade(user, e.session, new Date(e.at), e.word, e.ids, e.answers);
  return user;
}
export function plan(index: Index, p: Progress, now: Date) {
  const user = restore(p);
  const start = new Date(now).setHours(0, 0, 0, 0);
  const seen = new Set<string>();
  let today = 0;
  for (const e of p.events)
    for (const id of e.ids) {
      if (!seen.has(id) && e.at >= start) today++;
      seen.add(id);
    }
  const budget = Math.max(0, p.settings.budget - today);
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
export function submit(p: Progress, answers: boolean[], now: Date): Progress {
  const [task, ...queue] = p.queue;
  if (
    !task ||
    task.ids.length !== answers.length ||
    Array.from(answers).some((a) => typeof a !== "boolean")
  )
    throw Error("Incomplete attempt");
  return {
    ...p,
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
    events: p.events.slice(0, -1),
    queue: [{ ids, word }, ...p.queue],
  };
}
