import type { Index } from "./study.ts";

export type WorksheetItem = {
  text: string;
  reading?: string;
  meaning?: string;
};

export type NotebookCell = {
  index: number;
  row: number;
  col: number;
  character?: string;
  opacity: number;
  isKana: boolean;
  wordStart: boolean;
};

export type NotebookGrid = {
  text: string;
  cols: number;
  rows: number;
  cellSize: number;
  margin: number;
  viewWidth: number;
  viewHeight: number;
  cells: NotebookCell[];
};

const KANA_RE = /^[\p{Script=Hiragana}\p{Script=Katakana}ー]$/u;
const JAPANESE_RE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々]/u;

export function isKanaChar(ch: string): boolean {
  return KANA_RE.test(ch);
}

export function hasJapanese(text: string): boolean {
  return JAPANESE_RE.test(text);
}

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replaceAll("đ", "d")
    .replaceAll("Đ", "d")
    .toLowerCase()
    .trim();
}

export const DEFAULT_GUIDE_OPACITY = 0.42;
export const MIN_GUIDE_OPACITY = 0.045;

/**
 * Computes the open-notebook grid layout for any single kanji or multi-character
 * word (including hiragana/katakana). Inner writing squares sit edge-to-edge in
 * all 4 directions, surrounded by a generous outer writable paper margin.
 * Guided cells fade relative to `initialOpacity` down to a visible minimum floor.
 */
export function buildNotebookGrid(
  text: string,
  initialOpacity = DEFAULT_GUIDE_OPACITY,
): NotebookGrid {
  const glyphs = [...text.trim()].filter((ch) => !/\s/.test(ch)).slice(0, 8);
  const length = Math.max(1, glyphs.length);
  const cellSize = 400;
  const margin = 480;
  const base = Math.max(0.1, Math.min(1, initialOpacity));
  const floor = Math.min(MIN_GUIDE_OPACITY, base);

  let cols: number;
  let rows: number;
  let ratios: number[];

  if (length === 1) {
    cols = 5;
    rows = 2;
    ratios = [
      1,
      0.23 / 0.42,
      0.13 / 0.42,
      0.075 / 0.42,
      0.045 / 0.42,
      0.045 / 0.42,
      0,
      0,
      0,
      0,
    ];
  } else if (length === 2) {
    cols = 6;
    rows = 2;
    ratios = [1, 0.48, 0.22, 0.11, 0, 0];
  } else if (length === 3) {
    cols = 6;
    rows = 2;
    ratios = [1, 0.43, 0.15, 0];
  } else {
    cols = length;
    rows = 3;
    ratios = [1, 0.34, 0];
  }

  const repOpacities = ratios.map((ratio) =>
    ratio > 0 ? Math.round(Math.max(floor, base * ratio) * 1000) / 1000 : 0,
  );

  const repsPerRow = Math.floor(cols / length);
  const cells: NotebookCell[] = [];

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const repInRow = Math.floor(col / length);
      const charIndex = col % length;
      const repIndex = row * repsPerRow + repInRow;
      const opacity = repOpacities[repIndex] ?? 0;
      const ch = glyphs[charIndex];
      cells.push({
        index: row * cols + col,
        row,
        col,
        character: opacity > 0 ? ch : undefined,
        opacity,
        isKana: ch ? isKanaChar(ch) : false,
        wordStart: length > 1 && charIndex === 0,
      });
    }
  }

  return {
    text: glyphs.join("") || text,
    cols,
    rows,
    cellSize,
    margin,
    viewWidth: cols * cellSize + 2 * margin,
    viewHeight: rows * cellSize + 2 * margin,
    cells,
  };
}

function shuffleInPlace<T>(items: T[], random: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/**
 * Returns the candidate kanji followed by real Japanese words containing it
 * (including okurigana/hiragana words like 食べる or 激しい and compounds).
 * Pass `shuffle: true` to draw a fresh set of words for the same kanji.
 */
export function worksheetOptions(
  target: string,
  index?: Index,
  opts?: {
    shuffle?: boolean;
    exclude?: Iterable<string>;
    random?: () => number;
    limit?: number;
  },
): WorksheetItem[] {
  const trimmed = target.trim();
  if (!trimmed) return [];
  if (!index) return [{ text: trimmed }];

  const entry = index.chars.get(trimmed);
  const wordMatch = index.words.get(trimmed);
  const focalKanji = entry
    ? entry.id
    : [...trimmed].find((ch) => index.chars.has(ch));
  const focalEntry = focalKanji ? index.chars.get(focalKanji) : undefined;

  const primary: WorksheetItem = entry
    ? {
        text: entry.id,
        reading: entry.hv || undefined,
        meaning: entry.meaning,
      }
    : wordMatch
      ? {
          text: wordMatch.word,
          reading: wordMatch.reading,
          meaning: wordMatch.meaning,
        }
      : focalEntry?.example === trimmed
        ? {
            text: focalEntry.example,
            reading: focalEntry.reading,
            meaning: focalEntry.translation,
          }
        : { text: trimmed };

  if (!focalKanji) return [primary];

  const seen = new Set<string>([primary.text]);
  const items: WorksheetItem[] = [primary];

  if (!entry && focalEntry && !seen.has(focalEntry.id)) {
    seen.add(focalEntry.id);
    items.push({
      text: focalEntry.id,
      reading: focalEntry.hv || undefined,
      meaning: focalEntry.meaning,
    });
  }

  const allWords: WorksheetItem[] = [];
  const wordSeen = new Set<string>(seen);

  if (focalEntry?.example && !wordSeen.has(focalEntry.example)) {
    wordSeen.add(focalEntry.example);
    allWords.push({
      text: focalEntry.example,
      reading: focalEntry.reading,
      meaning: focalEntry.translation,
    });
  }

  const catalogWords = [...index.words.values()]
    .filter(
      (w) =>
        w.chars.includes(focalKanji) &&
        !wordSeen.has(w.word) &&
        [...w.word].length <= 6,
    )
    .sort((a, b) => a.frequency - b.frequency);

  for (const w of catalogWords) {
    wordSeen.add(w.word);
    allWords.push({
      text: w.word,
      reading: w.reading,
      meaning: w.meaning,
    });
  }

  const maxWords = opts?.limit ?? 6;
  if (opts?.shuffle) {
    const rand = opts.random ?? Math.random;
    const excluded = new Set(opts.exclude ?? []);
    const fresh = shuffleInPlace(
      allWords.filter((w) => !excluded.has(w.text)),
      rand,
    );
    const repeat = shuffleInPlace(
      allWords.filter((w) => excluded.has(w.text)),
      rand,
    );
    items.push(...[...fresh, ...repeat].slice(0, maxWords));
    return items;
  }

  // Default order: keep primary example first, then a balanced mix of
  // hiragana/okurigana words and frequent compounds.
  const firstExample =
    focalEntry?.example && allWords[0]?.text === focalEntry.example
      ? allWords.slice(0, 1)
      : [];
  const rest = firstExample.length ? allWords.slice(1) : allWords;
  const withKana = rest.filter((w) => [...w.text].some(isKanaChar));
  const kanjiOnly = rest.filter((w) => ![...w.text].some(isKanaChar));

  const picked: WorksheetItem[] = [...firstExample];
  for (const w of withKana.slice(0, 2)) {
    if (picked.length < maxWords) picked.push(w);
  }
  for (const w of kanjiOnly) {
    if (picked.length >= maxWords) break;
    picked.push(w);
  }
  for (const w of withKana.slice(2)) {
    if (picked.length >= maxWords) break;
    picked.push(w);
  }
  items.push(...picked);
  return items;
}

/**
 * Draws a new character or word to practice from the catalog (independent of FSRS).
 */
export function drawPracticeItem(
  index: Index,
  excludeText: string,
  kind: "char" | "word",
  random = Math.random,
): WorksheetItem | null {
  if (kind === "char") {
    const chars = [...index.chars.values()].filter((c) => c.id !== excludeText);
    if (!chars.length) return null;
    const pick = chars[Math.floor(random() * chars.length)];
    return {
      text: pick.id,
      reading: pick.hv || undefined,
      meaning: pick.meaning,
    };
  }
  const words = [...index.words.values()].filter(
    (w) => w.word !== excludeText && [...w.word].length <= 5,
  );
  if (!words.length) return null;
  const pick = words[Math.floor(random() * words.length)];
  return {
    text: pick.word,
    reading: pick.reading,
    meaning: pick.meaning,
  };
}

/**
 * Searches catalog kanji and words (including hiragana/okurigana) by kanji,
 * kana, Hán Việt (accent-insensitive), or meaning, and allows custom Japanese text.
 */
export function searchPracticeItems(
  rawQuery: string,
  index?: Index,
  limit = 10,
): WorksheetItem[] {
  const trimmed = rawQuery.trim();
  if (!trimmed) return [];
  const results: WorksheetItem[] = [];
  const seen = new Set<string>();

  if (index) {
    const q = normalizeSearch(trimmed);
    // 1. Exact kanji or word matches first.
    const exactChar = index.chars.get(trimmed);
    if (exactChar) {
      seen.add(exactChar.id);
      results.push({
        text: exactChar.id,
        reading: exactChar.hv || undefined,
        meaning: exactChar.meaning,
      });
    }
    const exactWord = index.words.get(trimmed);
    if (exactWord && !seen.has(exactWord.word)) {
      seen.add(exactWord.word);
      results.push({
        text: exactWord.word,
        reading: exactWord.reading,
        meaning: exactWord.meaning,
      });
    }

    // 2. Kanji matches (by character, Hán Việt, kana reading, or meaning).
    for (const c of index.chars.values()) {
      if (results.length >= limit) break;
      if (seen.has(c.id)) continue;
      if (
        c.id.includes(trimmed) ||
        c.reading.includes(trimmed) ||
        c.example.includes(trimmed) ||
        normalizeSearch(c.hv).includes(q) ||
        normalizeSearch(c.meaning).includes(q)
      ) {
        seen.add(c.id);
        results.push({
          text: c.id,
          reading: c.hv || undefined,
          meaning: c.meaning,
        });
      }
    }

    // 3. Word matches (by spelling, hiragana reading, or meaning).
    const wordMatches = [...index.words.values()]
      .filter(
        (w) =>
          !seen.has(w.word) &&
          [...w.word].length <= 6 &&
          (w.word.includes(trimmed) ||
            w.reading.includes(trimmed) ||
            normalizeSearch(w.meaning).includes(q)),
      )
      .sort((a, b) => a.frequency - b.frequency);

    for (const w of wordMatches) {
      if (results.length >= limit) break;
      seen.add(w.word);
      results.push({
        text: w.word,
        reading: w.reading,
        meaning: w.meaning,
      });
    }
  }

  // If the user typed valid Japanese text not already listed, allow practicing it directly.
  const compact = [...trimmed].filter((ch) => !/\s/.test(ch)).join("");
  if (compact && hasJapanese(compact) && !seen.has(compact)) {
    results.unshift({ text: compact.slice(0, 8) });
  }

  return results.slice(0, limit);
}
