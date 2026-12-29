# Learning to write from memory

[Docs](README.md) · [Writing pad](ink.md) · [Dictionary](dictionary.md)

A learner who reads advanced material may still struggle to write first-grade kanji. Track writing recall independently for each person and character. Reading a dictionary entry never changes the schedule.

## A review in Vietnamese

| Stage | What the learner sees and does |
| --- | --- |
| Prompt | **HỌC** · học (or English *study*) · がっこう. Give the Hán Việt reading, character meaning and one typical word entirely in hiragana. |
| Write | Write one character on the pad. The first **Hoàn tác** removes the last second of strokes, measured from the latest lift. Further taps remove one stroke each until you write again. **Xóa hết** clears this attempt. **Xem đáp án** works even when recall fails completely. |
| Compare | Keep the attempt visible alongside **学**. Show 学校 (がっこう), the meaning, on and kun readings and access to related words. The learner judges the result. |
| Rate | Tap ○ (**Nhớ**) to advance. Tap × (**Không nhớ**) to practice with the reference visible, then **Tiếp tục**. The back arrow restores the previous comparison and handwriting. |
| Continue | Save the attempt and its character ratings and move to the next card. Leaving before rating keeps the schedule intact. |

The writing screen shows three character counts in order: new (ochre), learning or relearning (red), and review (green). A session ends at zero in all three categories. A new or learning character marked × returns after one minute. Its first ○ schedules a ten-minute step, and the next ○ graduates it to regular review. A forgotten review returns after ten minutes. When a learning step comes due, it takes priority between exercises, as a single-character prompt. If the queue has no other exercises, a countdown stays open and resumes the session when the next step is due. On **Hôm nay**, pending future learning steps never block starting available new characters or due reviews; they continue to interrupt between exercises as soon as they come due. You can also pause and return through **Hôm nay**.

Use a generic page title during recall. Keep the answer out of example spellings, accessibility labels and page headings until reveal. Keep the prompt legible while writing. Keep the writing square the same size through recall, reveal and practice. Apply the chosen size to both squares. If they cannot fit side by side, wrap the reference below the attempt or use the tracing overlay.

## Learn by word

For 学校, compare and grade 学 first, then 校. Remembering 学 and forgetting 校 gives each character its own result with the same weight as a standalone review. For 食べ物, the writing targets are 食 and 物. Preserve the original spelling and reading for lookup and reveal.

Keep a per-learner history of word attempts and their character outcomes. Use it to vary exercises and identify difficult compounds. Only characters have schedules. Prefer compounds whose targets are all due. When an exercise includes an early review, update every target independently at the actual review time. Only offer words whose kanji all belong to grades 1–6. See [the eligibility decision](selection.md#decision-a--strict-eligibility-for-compound-practice-2026-12-16). Choose individual, compound or mixed practice. A word can introduce at most one new character. Charge the daily budget per new character. Mixed mode uses individual exercises when eligible words run out. In compound mode, unmatched learning steps also fall back to single characters, while unmatched regular reviews stay due.

## Screens and user stories

| Screen | Learner goal and behavior |
| --- | --- |
| Đăng nhập | Use my manually provisioned account. Show validation errors and route first-time learners to setup. |
| Mục tiêu | Choose a starting group (Lớp 1–6). Ask about revisiting earlier grades unless the learner chose Lớp 1. |
| Hôm nay | See how many kanji you met, how many are still learning, and how many graduated today. Resume study or open handwriting worksheets for today's graduates without affecting progress. |
| Thống kê | Open from the button next to **Học thêm hôm nay**. Compare introductions and graduations, check first-attempt recall on characters encountered before that day, and see upcoming reviews from current due dates. History defaults to seven days and can show 30 days. |
| Ôn tập | Complete the flow above. Show progress without exposing upcoming answers. |
| Kết quả | See each character's first result in the session, including misses corrected on a retry. Open handwriting worksheets without recording extra reviews. |
| Tra cứu | Browse the index by school grade or search by kanji, Hán Việt, kana or Japanese word across all levels. Show a clear empty state. |
| Chi tiết chữ Hán | Inspect a large Japanese glyph, level, Hán Việt, meaning, on/kun readings and compounds with readings and meanings. Tap another character to explore it. Return to the previous query or revealed card. |
| Tùy chọn | Open from the username dropdown to change study preferences. The same dropdown provides password change and sign-out. |

## Which kanji appear?

Only elementary grades 1–6 are eligible. During setup, offer first-session revision of grade 1 for starting grade 2, grade 2 for grade 3, grade 3 for grade 4, grades 3–4 for grade 5 and grades 4–5 for grade 6. Even the first encounter begins with a recall attempt.

The selected school grade sets the starting position. Lower-level revision changes initial sampling. Over time the full elementary index is eligible. Move some new slots toward bands where the learner struggles while preserving forward progress and the fixed budget. See [new-card selection](selection.md). FSRS handles individual review intervals.
