# Core prototype scope

[Roadmap](handoff.md) · [Selection rules and eligibility decision](selection.md) · [Study flow](study.md)

The prototype covers stages 1 and 2. Its purpose is to show which characters and compounds a learner would get, why they were selected and how the next session changes after partial recall.

Keep TypeScript source, behavioral tests, disposable data and experiment notes together in `kakencore/`. Run TypeScript directly with the installed Node.js 24. Use the parent workspace without a separate package, TypeScript configuration or library boundary. Move the code into the parent app later and merge or archive the notes.

## First checkpoint — data and rankings

1. Build a reproducible temporary index from the supplied archives. Join KANJIDIC and Hán Nôm by character, JMdict and JPDB/Netflix by spelling and available reading. Report source revisions, unmatched records, ambiguous readings and missing prompt fields. Distinguish JPDB kana-only ranks and absent markers. Use JPDB Kanji and KANJIDIC ranks as comparison points.
2. Rank all 1,026 elementary characters from the full vocabulary. Compare reciprocal rank with a flatter weighting and leave out one corpus at a time. Show which words drive outliers, grade and stroke distributions, band boundaries and representative characters.
3. Derive ordered targets from the original word. Keep spelling, reading, senses and positions. Compare eligible compounds by target count, including words with intervening hiragana. Count repeated targets, iteration marks and ambiguous prompts separately before proposing handling. Retain excluded words for lookup and exposure estimates.
4. Compare arithmetic mean, geometric mean and weakest constituent popularity on the same compounds. Examine words with very different constituent ranks, obscure combinations of common characters and length effects. Show observed word frequency separately. Compare using it as a tie-breaker or familiarity filter. Inspect sample prompts for both individual and word practice.

Deliver a rerunnable build, coverage tables, ranked examples with score breakdowns and a shortlist of choices supported by the results. The earlier two-kanji audit is a comparison point. Measure actual coverage after applying prompt checks.

## Second checkpoint — learner simulations

Apply the approved session and introduction policies. Keep three quantities visible in every trace: exercises shown, distinct new characters introduced and character reviews performed. Measure the effect of word history on repetition and explain why each exercise was selected.

- Compare same-grade learners with stable recall, basic-band weakness and subsequent recovery. Track forward progress, weak-band allocation and total new characters.
- Prefer all-due compounds. Measure due characters without a suitable partner, skipped candidates, early reviews and their lead times. Show the tradeoff between vocabulary familiarity and due coverage. Report what happens when compound candidates run out.
- Replay 学校 with 学 remembered and 校 forgotten. Compare each result with a standalone review from the same prior state and timestamp. Repeat with one early target. Keep one word attempt and independent character outcomes. Only the characters have due dates.
- Test that 食べ物 preserves the original word and targets 食 and 物, that 彼女 contributes exposure to 女 while staying outside exercises, and that grouping reviews does not create duplicate scheduled cards for the same session.

Deliver deterministic traces, focused tests, commands and findings. Identify remaining policy decisions before committing to production behavior. Production PostgreSQL design, synchronization, authentication, handwriting and the web interface follow in later stages.

## Approved retrieval behavior

- **A2.** A word may introduce at most one unseen character.
- **B1.** Count distinct new characters against the daily allowance. Report exercises and reviews separately.
- **C3.** Learners choose individual, compound or mixed practice. The retrieval algorithm defines the results that the future UI presents.
- **D1/D2.** When words run out, compound-only stops with remaining characters due. Mixed mode continues with individual exercises.

See the [run instructions](../kakencore/README.md), [ranking results](../kakencore/rankings.md) and [session simulations](../kakencore/sessions.md). Numerical parameters remain experimental.
