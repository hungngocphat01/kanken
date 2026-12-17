# Checkpoint 2 · Retrieving writing exercises

[Run the prototype](README.md) · [Rankings](rankings.md) · [Approved behavior](../docs/prototype.md)

The retrieval function takes a learner, a catalog, a timestamp and session options. It returns an ordered list with target IDs, reasons, candidate words and remaining due characters. The plan contains answers for offline grading. A future UI must hide those until reveal. Reading the plan leaves the learner state intact.

## Can the learner finish a queue using words?

For a controlled stress case, introduce the first 250 characters in popularity order and make all 250 due together. Allow ten new characters. Compare the same initial state at three cutoffs using the better observed rank across the two sources.

| Word rank cutoff | Target sequences | Due left with queue order | Due left with scarce partners first | New characters in compound mode |
|---|---:|---:|---:|---:|
| 10,000 | 3,848 | 40 | 14 | 3 |
| 30,000 | 11,918 | 21 | 5 | 8 |
| All observed | 50,031 | 5 | 0 | 3 |

Only two of the 250 lacked any all-due partner at 10,000 before selection. Greedy pairing consumed useful partners too soon. Counting each character's eligible all-due words once and starting with the fewest options recovered 26 additional reviews without relaxing familiarity. This heuristic can still miss valid combinations.

At 10,000 the first exercises include 私自身, 教会, 木場 and 伝言. Review these for naturalness before finalizing the cutoff. Broadening the pool increases coverage but can surface obscure words or names.

| Selected mode | Exercises | Word exercises | Due reviewed | New | Left due |
|---|---:|---:|---:|---:|---:|
| Individual | 260 | 0 | 250 | 10 | 0 |
| Compound | 115 | 115 | 236 | 3 | 14 |
| Mixed | 136 | 115 | 250 | 10 | 0 |

A fresh account has zero eligible compounds. Every compound needs at least one introduced partner. Compound-only can also be empty when partners are scheduled later. Expose this reason and the remaining due count to the learner. Switching modes stays their choice.

## Does word practice survive ordinary scheduling?

The figures below were recorded before the [first-session grade window](../docs/selection.md#start-and-adapt-per-learner) was narrowed.

Simulate one mixed session per day for 30 days with grade 6 placement, earlier-grade revision and ten new characters per day. Use ts-fsrs with fuzz disabled and map remembered to Good and forgotten to Again. Each simulated learner remembers first attempts. The weak profile forgets every delayed band 1 character. Recovery stops these failures on day 15. These deliberately extreme profiles test scheduling behavior.

| Profile | Reviews | New slots for weakness | Word exercises with fixed picks | With same-band substitution | Recent repeats with history off → on |
|---|---:|---:|---:|---:|---:|
| Stable | 510 | 0 | 16 | 59 | 5 → 4 |
| Weak | 1,961 | 98 | 839 | 919 | 242 → 69 |
| Recovery | 1,048 | 52 | 338 | 412 | 114 → 61 |

All introduced 300 characters. After all-due matching, substitute an unseen character from an already selected band when it forms a word with remaining due characters. Keep the lower-grade constraint for revision slots. The stable learner gets substantially more words this way. The earlier queue-order experiment gave 17 versus 63. The table uses scarce partners first throughout.

Prefer target sequences absent from the last 30 word attempts, then use constituent ranking. Repeats count occurrences, and the total number of exercises can change when different words are chosen. The recovery profile gained four weak-band slots daily from day 3 through day 15, then returned to forward progression. The persistent profile eventually exhausted band 1. A fixed new-character budget still allows a large review backlog.

## Review integrity and limits

The sampler currently excludes future cards, so all automated runs had zero early reviews. A separate replay in data/partial.json submits 学校 with 校 ten days early. The tests compare 学 remembered and 校 forgotten against separate reviews at the same instant. Both schedules update and the learner gets one word-history entry.

The retrieval-only run above assigns one timestamp per day. The app-session run in the same script uses the generated app catalog, 30 seconds per written character, and advances to the next due learning step when the queue empties. Both 30-day mixed-mode runs introduced and graduated 300 kanji. Every session ended with all three counters at zero. The steady learner needed 300 retries and averaged 5.8 minutes waiting per session. The learner with first misses and review lapses needed 442 retries after 142 misses and averaged 5.9 minutes waiting. These waits follow the configured learning intervals. The simulation measures workload and timing. Actual retention requires learner data.
