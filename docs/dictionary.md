# Building the kanji index

[Docs](README.md) · [Study flow](study.md)

Limit the character index and writing cards to the 1,026 Jōyō kanji in elementary grades 1–6. Preserve full compound spellings even when another character falls outside the index. Each character has a stable identity across dictionary releases. Both learners use the same entries. Each has a separate writing schedule keyed by account and character. A change to a compound, reading or school grade assignment must preserve that history.

## Expected Yomitan ZIPs

- JMdict is the sole source of Japanese word spellings, readings and senses. Join frequency metadata to its entries. Exclude Kenkyusha from imports.
- Kanji dictionary for on and kun readings. Check its character glosses and classification fields.
- Hán Việt dictionary for character-to-pronunciation mappings only. Obtain meanings separately.
- Several word-frequency dictionaries for [character popularity and bands](selection.md). Preserve spelling, optional reading, raw value, direction and source revision.

Use KANJIDIC’s `jouyou` tag and `grade` field. All 2,136 Jōyō entries in the supplied archive have a grade. Include grades 1–6 only. Exclude the 1,110 grade 8 entries from indexing, scoring and practice. A future JLPT mapping may provide approximate display labels only.

## What the app needs

| Record | Fields |
| --- | --- |
| Character | Literal character, Jōyō membership, derived popularity, coverage and band, KANJIDIC school grade, Hán Việt readings, Vietnamese or English glosses, on and kun readings |
| Word | Japanese spelling, kana reading, senses with language and source |
| Character in word | Character, word identifier, positions in the spelling |
| Source | Dictionary title, revision, attribution and license information |

For 学校 (がっこう), both 学 and 校 link to the word. A lookup for either character can show the complete spelling. A writing prompt for 学 shows the typical word only as がっこう. Store a preferred example per character with its full hiragana reading. Keep word readings intact since a compound's pronunciation can differ from the individual readings.

## When the archives arrive

1. Inspect each ZIP's index and sample records. Identify the source of each field, especially Jōyō membership, frequency, Hán Việt and school grade. Check the declared format against the [Yomitan schemas](https://github.com/yomidevs/yomitan/tree/master/ext/data/schemas). Record redistribution terms before shipping data.
2. Parse the supplied banks in a build step. Extract text from the actual glossary structures. Keep distinct readings and senses for identical spellings. Join character facts by literal character and word facts by spelling and reading. Flag ambiguous matches for inspection.
3. Derive the character-to-word links from spellings. Index exact character, Hán Việt, kana and word lookups. Keep tone marks for display and rank exact Vietnamese matches above accent-insensitive matches.
4. Report coverage by level, missing fields, conflicting level assignments and entries without usable prompts. Keep unclassified characters searchable. Resolve source priority from the actual data before assigning conflicting entries to a level.
5. Verify representative lookups and hiragana prompts before publishing a new dictionary version. Rebuild the dictionary independently of learner data.

Source-specific parsers, field precedence and example ranking depend on the archives. Follow the [development roadmap](handoff.md) to validate the joins and suggestions on real data in a temporary schema first.
