import { execFileSync } from "node:child_process";
import { readdirSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../dicts/", import.meta.url));
const data = new URL("data/", import.meta.url);
mkdirSync(data, { recursive: true });
export function save(name: string, value: unknown) {
  writeFileSync(new URL(name + ".json", data), JSON.stringify(value));
}

type NodeText =
  | string
  | NodeText[]
  | { content: NodeText; data?: { content: string } };
function english(node: NodeText, inside = false): string[] {
  if (typeof node === "string") return inside ? [node] : [];
  if (Array.isArray(node))
    return node.flatMap((child) => english(child, inside));
  if (!node?.content) return [];
  return english(node.content, inside || node.data?.content === "glossary");
}

type CharacterRow = [
  string,
  string,
  string,
  string,
  string[],
  Record<string, string>,
];
type Term = [string, string, string, string, number, NodeText[], number];
type Value = { value: number; displayValue: string };
type Rank = number | Value | { reading: string; frequency: Value };
const sources: Record<string, string> = {};
function* rows<T>(label: string, bank: string): Generator<T> {
  const files = readdirSync(root).filter(
    (name) => name.includes(label) && name.endsWith(".zip"),
  );
  if (files.length !== 1) throw Error("Expected one archive for " + label);
  const file = root + files[0];
  const read = (name: string) =>
    JSON.parse(
      execFileSync("unzip", ["-p", file, name], {
        encoding: "utf8",
        maxBuffer: 150_000_000,
      }),
    );
  const revision = read("index.json").revision;
  sources[files[0]] = revision;
  console.log("Reading", revision);
  const names = execFileSync("unzip", ["-Z1", file], {
    encoding: "utf8",
  }).split("\n");
  for (const name of names.filter((n) => n.startsWith(bank + "_")))
    yield* read(name);
}

export function targets(word: string) {
  return [...word].filter((c) => /\p{Unified_Ideograph}/u.test(c));
}
export function eligible(word: string, known: Set<string>) {
  const chars = targets(word);
  return (
    /^[\p{Unified_Ideograph}ぁ-ゖ]+$/u.test(word) &&
    chars.length >= 2 &&
    chars.every((c) => known.has(c))
  );
}

export function build() {
  const han = new Map(
    [...rows<CharacterRow>("hannom", "kanji_bank")].map((r) => [r[0], r]),
  );
  const reference = new Map(
    [...rows<[string, string, number]>("JPDB Kanji", "kanji_meta_bank")].map(
      (r) => [r[0], r[2]],
    ),
  );
  const chars = [...rows<CharacterRow>("KANJIDIC", "kanji_bank")]
    .filter((r) => r[3] === "jouyou" && Number(r[5].grade) <= 6)
    .map(([id, on, kun, , en, m]) => ({
      id,
      on,
      kun,
      en,
      grade: +m.grade,
      strokes: +m.strokes,
      hv: han.get(id)?.[1],
      vi: han.get(id)?.[4],
      kanjidic: Number(m.freq) || null,
      jpdb: reference.get(id),
    }));
  const known = new Set(chars.map((c) => c.id));
  if (known.size !== 1026) throw Error("Check elementary coverage");
  const terms = new Map<
    string,
    Map<string, { gloss: string[]; ids: number[] }>
  >();
  let aliases = 0;
  for (const [word, reading, tags, , , content, id] of rows<Term>(
    "JMdict",
    "term_bank",
  )) {
    if (!targets(word).some((c) => known.has(c))) continue;
    if (tags === "forms" || id < 0) {
      aliases++;
      continue;
    }
    if (!terms.has(word)) terms.set(word, new Map());
    const readings = terms.get(word)!;
    const entry = readings.get(reading) ?? { gloss: [], ids: [] };
    entry.gloss.push(...english(content));
    entry.ids.push(id);
    readings.set(reading, entry);
  }
  const words = [...terms].map(([word, readings]) => {
    const senses = [...readings].map(([reading, entry]) => ({
      reading,
      ...entry,
    }));
    const chars = targets(word);
    return {
      word,
      chars,
      positions: [...word].flatMap((c, i) => (known.has(c) ? [i] : [])),
      senses,
      eligible: eligible(word, known),
      ranks: [0, 0],
      matched: ["", ""],
    };
  });
  const lookup = new Map(words.map((w) => [w.word, w]));
  const audits = ["JPDB (", "Netflix"].map((name, i) => {
    const stats = {
      total: 0,
      kana: 0,
      absent: 0,
      outside: 0,
      noSpelling: 0,
      noReading: 0,
      matched: 0,
      distinct: 0,
    };
    for (const [word, , raw] of rows<[string, string, Rank]>(
      name,
      "term_meta_bank",
    )) {
      stats.total++;
      const item =
        typeof raw === "number"
          ? { value: raw, displayValue: "" }
          : "frequency" in raw
            ? raw.frequency
            : raw;
      const reading =
        typeof raw === "object" && "reading" in raw ? raw.reading : "";
      if (item.displayValue.includes("❌")) {
        stats.absent++;
        continue;
      }
      if (item.displayValue.includes("㋕")) {
        stats.kana++;
        continue;
      }
      if (!targets(word).some((c) => known.has(c))) {
        stats.outside++;
        continue;
      }
      const entry = lookup.get(word);
      if (!entry) {
        stats.noSpelling++;
        continue;
      }
      if (reading && !terms.get(word)!.has(reading)) {
        stats.noReading++;
        continue;
      }
      stats.matched++;
      if (!entry.ranks[i]) stats.distinct++;
      if (
        !entry.ranks[i] ||
        (!reading && entry.matched[i]) ||
        (Boolean(reading) === Boolean(entry.matched[i]) &&
          item.value < entry.ranks[i])
      ) {
        entry.ranks[i] = item.value;
        entry.matched[i] = reading;
      }
    }
    return stats;
  });
  const audit = {
    sources,
    aliases,
    words: words.length,
    ambiguous: words.filter((w) => w.senses.length > 1).length,
    noGloss: words.filter((w) => !w.senses.some((s) => s.gloss.length)).length,
    missingHV: chars.filter((c) => !c.hv).map((c) => c.id),
    audits,
  };
  console.log(audit);
  save("audit", audit);
  save("characters", chars);
  save("words", words);
  return { chars, words };
}
export type Dataset = ReturnType<typeof build>;
export type Word = Dataset["words"][number];
if (import.meta.main) build();
