import { readFileSync } from "node:fs";
import { save, type Dataset, type Word } from "./index.ts";

export function load<T>(name: string): T {
  return JSON.parse(
    readFileSync(new URL("data/" + name + ".json", import.meta.url), "utf8"),
  );
}
export function weights(words: Word[], source: number, power: number) {
  const sorted = words
    .filter((w) => w.ranks[source])
    .sort((a, b) => a.ranks[source] - b.ranks[source]);
  const result = new Map<string, number>();
  let total = 0;
  for (let start = 0; start < sorted.length; ) {
    let end = start + 1;
    while (
      end < sorted.length &&
      sorted[end].ranks[source] === sorted[start].ranks[source]
    )
      end++;
    const weight = ((start + 1 + end) / 2) ** -power;
    for (const w of sorted.slice(start, end)) result.set(w.word, weight);
    total += weight * (end - start);
    start = end;
  }
  for (const [id, v] of result) result.set(id, v / total);
  return result;
}
const cuts = [10, 25, 35, 43, 50, 57, 65, 75, 88, 100];
function ranking({ words, chars }: Dataset, power: number, sources: number[]) {
  const tables = sources.map((i) => weights(words, i, power));
  const scores = new Map(
    chars.map((c) => [
      c.id,
      { ...c, score: 0, drivers: [] as { word: string; weight: number }[] },
    ]),
  );
  for (const w of words) {
    const weight =
      tables.reduce((sum, t) => sum + (t.get(w.word) ?? 0), 0) / tables.length;
    if (!weight) continue;
    for (const id of new Set(w.chars)) {
      const entry = scores.get(id);
      if (!entry) continue;
      entry.score += weight;
      entry.drivers.push({ word: w.word, weight });
    }
  }
  const sorted = [...scores.values()].sort((a, b) => b.score - a.score);
  let band = 1;
  return sorted.map((c, i) => {
    if (
      i &&
      sorted[i - 1].score !== c.score &&
      i >= Math.round((cuts[band - 1] * sorted.length) / 100)
    )
      band++;
    return {
      ...c,
      rank: i + 1,
      band,
      drivers: c.drivers.sort((a, b) => b.weight - a.weight).slice(0, 6),
    };
  });
}
export type Ranked = ReturnType<typeof ranking>;
function correlation(a: number[], b: number[]) {
  const center = (v: number[]) => {
    const mean = v.reduce((s, x) => s + x, 0) / v.length;
    return v.map((x) => x - mean);
  };
  const dot = (x: number[], y: number[]) =>
    x.reduce((s, v, i) => s + v * y[i], 0);
  const x = center(a),
    y = center(b);
  return +(dot(x, y) / Math.sqrt(dot(x, x) * dot(y, y))).toFixed(3);
}
function comparison(r: Ranked) {
  function rho(key: "kanjidic" | "jpdb") {
    const shared = r.filter((c) => c[key]).sort((a, b) => a[key]! - b[key]!);
    const byScore = [...shared].sort((a, b) => a.rank - b.rank);
    return correlation(
      shared.map((_, i) => i),
      shared.map((c) => byScore.indexOf(c)),
    );
  }
  return {
    kanjidic: rho("kanjidic"),
    jpdb: rho("jpdb"),
    first: r
      .slice(0, 15)
      .map((c) => c.id)
      .join(""),
  };
}
export function prompt(w: Word) {
  const valid = w.senses.filter(
    (s) => s.gloss.length && /^[ぁ-ゖー]+$/.test(s.reading),
  );
  return valid.find((s) => s.reading === w.matched[0]) ?? valid[0];
}
export function compounds(words: Word[], r: Ranked) {
  const scores = new Map(r.map((c) => [c.id, c.score]));
  return words
    .filter(
      (w) =>
        w.eligible &&
        w.ranks.some(Boolean) &&
        prompt(w) &&
        new Set(w.chars).size === w.chars.length,
    )
    .map((w) => {
      const values = w.chars.map((id) => scores.get(id)!);
      const sense = prompt(w)!;
      return {
        word: w.word,
        chars: w.chars,
        reading: sense.reading,
        meaning: sense.gloss[0],
        ranks: w.ranks,
        frequency: Math.min(...w.ranks.filter(Boolean)),
        arithmetic: values.reduce((a, b) => a + b) / values.length,
        geometric: values.reduce((a, b) => a * b) ** (1 / values.length),
        weakest: Math.min(...values),
      };
    });
}
export type Compound = ReturnType<typeof compounds>[number];
export function analyze() {
  const words = load<Word[]>("words"),
    chars = load<Dataset["chars"]>("characters");
  const dataset = { words, chars };
  const trials: Record<string, ReturnType<typeof comparison>> = {};
  for (const p of [1, 0.75, 0.5]) {
    for (const sources of [[0], [1], [0, 1]]) {
      const key = p + "-" + sources.join("");
      const ranked = ranking(dataset, p, sources);
      trials[key] = comparison(ranked);
      save("ranking-" + key, ranked);
    }
  }
  console.table(trials);
  const r = load<Ranked>("ranking-0.75-01");
  const pool = compounds(words, r);
  save("pool", pool);
  const byWord = new Map(words.map((w) => [w.word, w]));
  const examples = r.map((c) => {
    const word = c.drivers
      .map((d) => byWord.get(d.word)!)
      .find((w) => w.word !== c.id && prompt(w));
    return {
      id: c.id,
      hv: c.hv,
      meaning: c.en[0],
      example: word?.word,
      reading: word && prompt(word)?.reading,
    };
  });
  save("prompts", examples);
  const bands = cuts.map((_, i) => {
    const rows = r.filter((c) => c.band === i + 1);
    return {
      band: i + 1,
      count: rows.length,
      first: rows[0].id,
      last: rows.at(-1)!.id,
      sample: rows
        .filter((_, j) => j % Math.ceil(rows.length / 10) === 0)
        .map((c) => c.id)
        .join(""),
      grades: [1, 2, 3, 4, 5, 6]
        .map((g) => rows.filter((c) => c.grade === g).length)
        .join("/"),
      strokes: +(rows.reduce((s, c) => s + c.strokes, 0) / rows.length).toFixed(
        1,
      ),
    };
  });
  console.table(bands);
  const lengths: Record<number, number> = {};
  for (const w of pool)
    lengths[w.chars.length] = (lengths[w.chars.length] ?? 0) + 1;
  const counts = {
    lengths,
    mixed: pool.filter((w) => w.chars.length !== [...w.word].length).length,
    repeated: words.filter(
      (w) => w.eligible && new Set(w.chars).size < w.chars.length,
    ).length,
    iteration: words.filter((w) => w.word.includes("々")).length,
    ambiguous: pool.filter((w) => byWord.get(w.word)!.senses.length > 1).length,
    noExample: examples
      .filter((e) => !e.example)
      .map((e) => e.id)
      .join(""),
  };
  console.log(counts);
  const comparisonRows = [];
  for (const method of ["arithmetic", "geometric", "weakest"] as const) {
    for (const cap of [Infinity, 10000]) {
      const rows = pool
        .filter((w) => w.frequency <= cap)
        .sort((a, b) => b[method] - a[method] || a.frequency - b.frequency);
      const top = rows.slice(0, 100);
      comparisonRows.push({
        method,
        cap: String(cap),
        count: rows.length,
        coverage: new Set(rows.flatMap((w) => w.chars)).size,
        rareTop100: top.filter((w) => w.frequency > 10000).length,
        examples: top
          .slice(0, 10)
          .map((w) => w.word)
          .join(" "),
      });
    }
  }
  console.table(comparisonRows);
  save("comparison", { counts, bands, trials, comparisonRows });
}
if (import.meta.main) analyze();
