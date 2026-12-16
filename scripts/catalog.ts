import { writeFileSync } from "node:fs";
import type { Word } from "../kakencore/index.ts";
import { load, prompt, type Compound, type Ranked } from "../kakencore/rank.ts";
const prompts = new Map(
  load<{ id: string; example: string; reading: string }[]>("prompts").map(
    (p) => [p.id, p],
  ),
);
const examples = new Set([...prompts.values()].map((p) => p.example));
const translations = new Map(
  load<Word[]>("words")
    .filter((w) => examples.has(w.word))
    .map((w) => [w.word, prompt(w)!.gloss[0]]),
);
const chars = load<Ranked>("ranking-0.75-01").map(
  ({ id, hv = "", grade, band, on, kun, en, vi = [] }) => {
    const { example, reading } = prompts.get(id)!;
    const gloss = vi[0]?.replace(/^\[.+?\]\s*/, "");
    const meaning =
      !hv.includes(" ") &&
      gloss &&
      gloss.length <= 55 &&
      !/\p{Script=Han}/u.test(gloss)
        ? gloss
        : en.slice(0, 3).join(", ");
    return {
      id,
      hv,
      grade,
      band,
      on,
      kun,
      meaning,
      example,
      reading,
      translation: translations.get(example),
    };
  },
);
const words = load<Compound[]>("pool")
  .filter((w) => w.frequency <= 10000)
  .map(({ word, chars, reading, meaning, frequency, geometric }) => ({
    word,
    chars,
    reading,
    meaning,
    frequency,
    geometric,
  }));
writeFileSync("static/catalog.json", JSON.stringify({ chars, words }));
console.log(
  "Browser catalog:",
  chars.length,
  "characters and",
  words.length,
  "words",
);
