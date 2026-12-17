# Choosing new kanji

[Docs](README.md) · [Dictionary](dictionary.md) · [Study flow](study.md)

**Agreed behavior.** Estimate character popularity from several word-frequency dictionaries. Use more intermediate bands than basic or advanced bands and allow unequal sizes. The selected school grade initializes a learner's position. Subsequent selection can reach all 1,026 elementary kanji. When writing results expose a weak band, give it more of the fixed new-card budget while preserving forward progress. FSRS controls the next review of each introduced card.

**Proposed baseline.** The formulas, cutoffs and quotas below are starting values for evaluation. Popularity estimates exposure to written words. A common character can still be hard to write.

## Build one shared ranking

1. Join each frequency archive to the word dictionary by exact spelling and, when supplied, reading. Inspect the [Yomitan term metadata schema](https://github.com/yomidevs/yomitan/blob/master/ext/data/schemas/dictionary-term-meta-bank-v3-schema.json) and source documentation. Confirm whether high or low values indicate common words. Hold out sources with ambiguous direction.
2. Within a source, count a spelling-only record once across all readings and senses. When only reading-specific records exist, keep the most frequent matched reading per spelling as a conservative proxy. Preserve the other readings for lookup. Never transfer kana-only popularity to a guessed kanji spelling.
3. Sort matched spellings most frequent first, assigning tied values their average rank. Give spelling w at rank r weight 1/r. For each eligible elementary character k, sum the weights of spellings containing k once each. Divide by the sum of weights over all matched spellings containing at least one eligible elementary kanji in this source.
4. Average those normalized scores over distinct usable sources with equal weight. An absent character contributes zero in that source. Record source coverage alongside the score. Review low-coverage outliers and keep characters missing from every source in an unranked exploration pool.
5. Sort descending by score. Keep ties together at boundaries. Version scores and band assignments with the dictionary. Preserve review history by character across rebuilds.

For example, if 学校 ranks 10 and 学生 ranks 20, they contribute 0.15 to 学 before normalization. 校 receives 0.10 from 学校. Adding another sense of 学校 changes neither total. A word containing the same character twice contributes once to that character.

## Form bands from the global ranking

| Region | Proposed cumulative percentile endpoints, most popular first |
| --- | --- |
| Basic | 10%, 25% |
| Intermediate | 35%, 43%, 50%, 57%, 65%, 75% |
| Advanced | 88%, 100% |

This gives six finer intermediate bands and two at either end. Compute boundaries once across ranked elementary kanji so both learners see the same bands. Publish counts, representative characters, source coverage and school grade distribution per band before settling the boundaries.

## Start and adapt per learner

- Seed the forward band from the median popularity position of characters assigned to the selected KANJIDIC grade. Initial revision allows lower-grade introductions for 2 → 1, 3 → 2, 4 → 3, 5 → 3–4 and 6 → 4–5. Grade 1 has no initial revision option. In the first session with revision enabled, apply the grade window to all new picks below the starting grade, including compound substitutions. Draw revision slots from the listed lower grades across bands. Both paths subsequently explore the whole index.
- Before each new session, look at the latest delayed review per character among the last 20 distinct characters reviewed in each band. Exclude first encounters and same-session retries. Score forgotten as 1 and remembered as 0. Use the mean after at least five distinct observations. Treat smaller samples as uncertain.
- Reserve half the new slots, rounded up, for the forward band. Advance toward less popular bands as unseen cards run out. Use one remaining slot for exploration, rotating through underobserved bands and unranked characters. Give remaining slots to the highest-scoring weak band with a mean of at least 0.30. Without a qualifying band, use these slots for forward progress. For budgets of one or two, alternate forward and adaptive slots across sessions. Alternate adaptive slots between exploration and weak-band practice when both apply.
- Within a band take unseen, prompt-ready characters in popularity order. Skip exhausted pools and fill spare slots from the next eligible pool, wrapping around the ranking. Stop at the budget or when candidates run out. Keep due reviews separate. Freeze the downloaded session order and incorporate synced ratings into future selections.

**Example.** With ten new slots, suppose a learner choosing grade 6 starts in intermediate band 4. In basic band 2, two forgotten and three remembered ratings give a weakness score of 0.40. Allocate five forward cards, four basic-band cards and one exploratory card. Once basic-band recall improves below the weakness threshold, those four slots return to forward progress unless another band qualifies.

## Verify before rollout

Check duplicate senses, tied ranks, opposite source directions and missing coverage. Compare the ranking with each source omitted in turn to spot corpus bias. Simulate two learners starting at the same school grade with different recall histories. Verify that only the struggling learner receives extra cards from the weak band, total new cards stay bounded, due dates stay intact and opting out of initial revision still allows later adaptation.

## Word practice priority

Prefer words whose targets are all due. Avoid pulling future reviews forward when choosing exercises. Once answered, every graded character receives full credit or failure at the actual attempt time, including early reviews.

### Decision A — Strict eligibility for compound practice (2026-12-16)

**Accepted for the initial version.** After stripping hiragana, require every kanji in the word to belong to the 1,026 elementary characters. Accept 学校 and 食べ物 (食 and 物). Exclude 彼女 as a whole because 彼 falls outside the set. Keep the full vocabulary for exposure estimates and dictionary examples, including advanced vocabulary familiar to intermediate learners.

**Why.** Every character the learner writes receives an independent grade and contributes to a tracked schedule. Showing an out-of-scope character would give a partial answer. Asking the learner to write it would leave some effort untracked. Strict eligibility avoids both issues while retaining roughly three quarters of common two-kanji candidates.

A local Node.js audit counted distinct JMdict spellings with exactly two unified ideographs and at least one elementary character. Match frequency readings where present and omit JPDB kana-only and absent markers. At source ranks up to 10,000, the all-elementary rule retains 2,215 of 2,941 JPDB spellings and 2,169 of 2,767 Netflix spellings. Together the retained 2,814 spellings cover 913 elementary characters. Across all ranks each source covers all 1,026. These counts measure availability before checking prompt quality or due dates.

**When to revisit.** The cost is losing familiar compounds such as 彼女 and 結婚. In session simulations, measure how often a due character has no suitable all-due compound under A and how often allowing mixed-grade words would help. Reconsider if the restriction repeatedly leaves learners with obscure or repetitive exercises, or when the tracked character set expands.

### Ranking exercises

Derive compound priority from the popularity of its constituent kanji. Compare aggregation methods using actual examples. Preserve raw word frequencies separately to avoid feeding derived scores back into the character ranking. Use word history to evaluate repetition and variety.
