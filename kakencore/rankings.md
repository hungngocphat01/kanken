# Checkpoint 1 · What the archives support

[Run the prototype](README.md) · [Selection rules](../docs/selection.md)

The six local archives give every elementary character a frequency signal and at least one example with a kana reading. That does not guarantee a usable prompt. For 学 the extracted fields give học, study, がっこう. For 校 the first English gloss is “exam” and the Hán Nôm entry supplies three readings, giáo, hiệu and hào. The intended school sense needs disambiguation. 畑 has no Hán Việt reading. Keep these fields visible during prompt review.

## Join audit

KANJIDIC and Hán Nôm joined by character. JMdict supplied 187,985 distinct spellings containing at least one of the 1,026 targets after removing 86,014 alternate-form and redirect rows. Of those spellings 9,980 had multiple readings and 15 lacked extracted English glosses. The temporary index keeps JMdict sequence IDs and glosses by reading. See data/audit.json for revisions and counts.

| Frequency rows | JPDB | Netflix |
|---|---:|---:|
| Total | 515,231 | 129,141 |
| Marked absent | 295,165 | 0 |
| Kana reading frequency | 63,230 | 0 |
| Outside elementary exposure set after exclusions | 50,626 | 42,940 |
| Missing spelling | 3,976 | 14,735 |
| Missing exact reading | 538 | 0 |
| Matched rows | 101,696 | 71,466 |
| Distinct matched spellings | 101,293 | 71,466 |

Treat Netflix values as ascending ranks based on its ordered records starting の, だ, は. JPDB explicitly declares ranks. 学校 has written rank 563 in JPDB and rank 457 in Netflix. Its JPDB hiragana rank 55,000 belongs to a separate channel. 彼女 contributes to 女 even though it fails the compound exercise filter.

## Ranking tradeoff

Within each corpus rerank matched spellings with average ranks for ties. Normalize inverse powers of rank by total weight, credit each distinct eligible character once per spelling and average sources equally. Higher scores mean more exposure. Compare the resulting ordering with the two character lists on shared entries.

| Exponent | KANJIDIC rank correlation | JPDB Kanji rank correlation |
|---|---:|---:|
| 1 | .696 | .952 |
| .75 | .715 | .918 |
| .5 | .716 | .862 |

Use .75 for simulations. Moving to .5 barely changes KANJIDIC agreement and loses more JPDB agreement. JPDB Kanji shares a source with JPDB word ranks, so agreement is only a diagnostic. At .75 JPDB alone yields .694 and .920, Netflix alone .727 and .898. The choice matters for characters concentrated in one word. 忘 moves from 304 at exponent 1 to 625 at .75, driven by 忘れる, 忘れ物 and 忘れ去る.

| Band | Size | Sample in popularity order | Mean strokes |
|---|---:|---|---:|
| Basic 1 | 103 | 人分合本体食意全身音 | 7.2 |
| Basic 2 | 154 | 声相強品三打料平売光 | 8.7 |
| Intermediate 1 | 102 | 続和果追歩精台始族古 | 9.7 |
| Intermediate 2 | 82 | 験紙願読独毛支構敵処 | 9.8 |
| Intermediate 3 | 72 | 広商察製歌老折武温 | 9.5 |
| Intermediate 4 | 72 | 弁除準姿復鼻旅導雑 | 10.5 |
| Intermediate 5 | 82 | 遺八周責将裁右条従比 | 9.1 |
| Intermediate 6 | 103 | 仮賞評借雲宙域因党厳 | 10.1 |
| Advanced 1 | 133 | 久村否停妹律徳橋拝蒸 | 10.2 |
| Advanced 2 | 123 | 寸季飼拾誠笛湖賀孝滋 | 9.8 |

The grade 1–6 starting ranks (upper median) are 175, 252, 395, 598, 561 and 750. Grades 4 and 5 invert. The bands measure exposure, and stroke counts overlap substantially. The grade histograms and boundary characters are in data/comparison.json. Treat these percentile boundaries as trial settings.

## Word selection

Require at least two distinct targets, a hiragana reading, an English gloss and one observed rank. Hold out 1,882 otherwise eligible spellings with repeated targets until duplicate grading is defined. Separately flag 526 indexed spellings containing 々. The resulting 55,421 candidates include 31,316 with two targets, 14,347 with three and 9,758 longer ones. Of these, 13,065 include hiragana and 3,786 have multiple readings. The prototype prefers the matched JPDB reading, then the first usable reading.

一人, 一人で and もう一人 all score identically on constituent popularity. With raw corpus rank only breaking ties, 74 of the top 100 arithmetic-mean results fall outside both top 10,000 lists. Geometric mean gives 76 and minimum gives 69. The whole top ten for all three methods uses 一 and 人. Changing the aggregation alone cannot fix repetition.

For simulations group by ordered writing targets and keep the most frequent spelling by best observed rank. Prefer geometric mean to temper very uneven pairs without letting the rarest character fully determine the score. For 図書館 the arithmetic, geometric and minimum scores are .002005, .001532 and .000754. The top-10,000 filter leaves 4,139 spellings, 3,848 writing sequences and 943 characters. This includes longer words and hiragana, broadening the earlier two-ideograph audit. Compare looser filters in [checkpoint 2](sessions.md).
