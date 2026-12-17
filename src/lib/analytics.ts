import { restore, type Progress } from "./study.ts";

type Day = {
  date: Date;
  introduced: number;
  graduated: number;
  reviewed: number;
  remembered: number;
};

function dayAt(date: Date, offset = 0) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);
}

export function studyAnalytics(progress: Progress, now: Date, length: 7 | 30) {
  const days: Day[] = Array.from({ length }, (_, i) => ({
    date: dayAt(now, i + 1 - length),
    introduced: 0,
    graduated: 0,
    reviewed: 0,
    remembered: 0,
  }));
  const history = new Map(days.map((day) => [+day.date, day]));
  const firstDate = new Map<string, number>();
  const counted = new Map<number, Set<string>>();
  for (const event of progress.events) {
    if (event.at > +now) continue;
    const date = +dayAt(new Date(event.at));
    const day = history.get(date);
    event.ids.forEach((id, i) => {
      const answer = event.answers[i];
      if (typeof answer !== "boolean") return;
      const first = firstDate.get(id);
      if (first === undefined) firstDate.set(id, date);
      if (!day) return;
      if (first === undefined) day.introduced++;
      if (first === undefined || first >= date) return;
      const seen = counted.get(date) ?? new Set<string>();
      if (seen.has(id)) return;
      seen.add(id);
      counted.set(date, seen);
      day.reviewed++;
      if (answer) day.remembered++;
    });
  }

  const { cards, graduated } = restore(progress);
  for (const at of graduated.values()) {
    const day = history.get(+dayAt(new Date(at)));
    if (day && at <= +now) day.graduated++;
  }

  const forecast = Array.from({ length: 8 }, (_, i) => ({
    date: dayAt(now, i),
    count: 0,
  }));
  const dueByDate = new Map(forecast.map((day) => [+day.date, day]));
  let dueNow = 0;
  for (const { due } of cards.values()) {
    if (due <= now) dueNow++;
    else {
      const day = dueByDate.get(+dayAt(due));
      if (day) day.count++;
    }
  }
  return { days, dueNow, forecast };
}
