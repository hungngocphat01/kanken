# App walkthrough

[Setup](../README.md) · [Study decisions](study.md) · [Hardware checks](ink.md)

Kanken combines local handwriting and retrieval with username sign-in and PostgreSQL synchronization.

## Data milestone

The app and simulations share [retrieval and grading](../src/lib/retrieve.ts). The [catalog exporter](../scripts/catalog.ts) projects the temporary rankings, prompts and eligible word pool into a single local asset. It keeps the experimental 0.75 exponent and 10,000 cutoff. Character prompts use a short Vietnamese gloss where available and English otherwise. These automatic glosses and readings still need review. The catalog contains answers, so concealment during recall is a presentation rule.

## Onboarding milestone

Sign in with the username and password provided by the operator. Pick a starting grade by its examples, then set a daily allowance of 5, 10, 15 or 20 new characters. Setup shows which earlier grades can fill [first-session revision slots](selection.md#start-and-adapt-per-learner). The initial session starts directly in mixed mode. A new profile has no due partners, so it begins with individual prompts.

Return to **Hôm nay** to see progress and the next action. Open **Tùy chọn** to set the starting grade, change the goal or choose individual, compound or mixed practice for the next session. Compound mode explains missing partners and offers the switch back to mixed. Changing settings leaves the current queue intact.

## Session controls milestone

**Tùy chọn** sets the daily allowance per profile from 0 to 1,026 new kanji. Zero allows reviews only. **Học thêm hôm nay** adds N more slots for this local day. Repeated increases accumulate and expire at midnight. An active queue stays intact. The next session uses the new allowance. **Lượt ôn tiếp theo** shows hours and minutes remaining until the earliest future review.

The vertical toolbar on the right contains the previous character, stroke undo, clear, skip and permanent mastery controls. For a compound, reveal first to act on a specific character.

- **Để buổi sau** moves past this character without a grade. A due card stays due. A new character gets priority for the next available new slot, subject to mode eligibility.
- **Đã thuộc vĩnh viễn** requires confirmation. This profile stops receiving the character as a target, including inside compounds. The back arrow can undo the action in the current session.
- Neither action consumes a new slot or produces a memory rating. Other characters in the same word retain their independent results.

## Live pen settings and toolbar hints

Each new study session shows the toolbar labels on the right for two seconds. Pausing, resuming or changing cards leaves them hidden. Tap ⓘ in the upper right to restart the two-second hint.

The sliders icon in the right toolbar opens **Cài đặt bút** alongside practice. It moves below the writing area if there is too little horizontal space. **Loại bút** selects **Bút mực**, **Bút lông** or **Bút chì** for the next stroke. Completed strokes retain their own tool. **Độ mượt** and **Cỡ ngòi bút** replay existing ink from the original samples. **Kích thước ô** scales both writing and reference squares together. The browser remembers these values across cards and sessions, like the tracing switch. On narrow screens the two equal squares wrap if they cannot fit alongside each other.

## Writing and grading milestone

**Xem đáp án** accepts a blank pad. The first **Hoàn tác** removes strokes lifted within one second of the most recent lift. Further taps remove one stroke each until you write again. **Dùng ngón tay** enables finger drawing alongside the pen. It starts off, including on iPhone, and stays local to this browser. The pad stores normalized points in memory, draws live ink separately and redraws completed strokes on resize.

On reveal choose **Cạnh nhau** for a separate reference or **Viết đè** to trace a faint Japanese glyph beneath the ink. This choice is local to the browser and persists across sessions and profiles. On phones, compound recall shows both writing cells. Revealing a character expands its cell into the width available beside the toolbar. The grading buttons sit just below the canvas and keep the expanded cell size when you choose ×. Alternate Hán Việt readings appear together. For multiple readings the prompt uses up to three KANJIDIC glosses because the first Vietnamese sense may belong to a different reading. For example, the first meaning supplied for 弁 describes a hat. The example word translation comes from JMdict. 畑 lacks Hán Việt, so its cue uses a dash.

Tap ○ for **Nhớ** to advance immediately. Tap × for **Không nhớ** to keep writing at the original pad size, then **Tiếp tục**. Practice strokes do not create additional grades. The last character saves the entire exercise. Use the right toolbar arrow during practice or the arrow on the summary to step back one character. It reopens the comparison with the original ink and removes the completed result before regrading. The next pad also keeps its ink. This works within the active session until a reload or profile change. The summary lets you expand missed characters without grading again.

## Optional handwriting practice

At the end of a session, each character graded ○ or × has a **Luyện chữ này** button, and **Hôm nay** also provides **Vở luyện viết tự do** (plus **Luyện chữ đã học hôm nay** once characters graduate). The open white notebook sheet uses the same [Pad](../src/lib/Pad.svelte) canvas as study, placing touching inner squares edge-to-edge in all four directions inside a wide outer writable paper margin. Single characters use a 5×2 layout with five progressively lighter guides on the first row and one guide followed by four empty cells on the second row. Multi-character words (including hiragana) repeat across touching notebook rows with kana scaled slightly smaller than kanji.

The worksheet header offers a stable strip of related words (with a shuffle button at the end of the strip for fresh word batches), a top-right shuffle button to draw another candidate kanji, and a search picker for catalog entries or custom Japanese text. **Cài đặt bút** adds **Độ đậm chữ mẫu** (`10%–100%`, default `42%`), scaling guided cells relative to the chosen opacity down to a `4.5%` minimum floor.

Pinch or tap the magnifier buttons to zoom from 50% to 1,000% of the fitted size. Drag with two fingers to move the page. Zooming runs on the GPU during gestures and commits layout size on release so Safari keeps guides and ink sharp. Two centered toolbars, above and below the sheet, provide zoom, fit, undo, clear, finger drawing and the same pen settings as study. Closing the sheet discards the temporary ink and returns to the same results. No review, word history, budget or schedule is written.

## Frontend refinement

**Hôm nay** puts today's date, the next study action and daily progress together in one card, with a grouped action list below. Setup, preferences, analytics and results share the same restrained stationery controls and responsive layout. Native dialogs handle the daily allowance increase and permanent mastery confirmations with backdrop light-dismiss and scroll containment. The [Icon Composer project](../design/Kanken.icon) uses a single 漢 glyph from Noto Sans JP. Its 192 px PNG export serves as the header mark and favicon.

[Global styles](../src/routes/style.css) define typography, spacing, panels, focus states and controls. Study and worksheet components own their layout. [DrawGrid](../src/lib/DrawGrid.svelte) coordinates study cells, and [Pad](../src/lib/Pad.svelte) handles input and rendering for both the two-box study cell (outer writable canvas + centered inner alignment box) and the single-canvas open notebook. [worksheet.ts](../src/lib/worksheet.ts) builds notebook grids, related word lists and search/draw helpers. Pan at any scale with the usual touch gesture or arrow keys when the sheet has focus. Escape closes the picker or returns to the worksheet button.

The language selector in the header defaults to Vietnamese and remembers Vietnamese or English in the browser. Edit the typed catalogs in [`src/lib/i18n`](../src/lib/i18n) for interface copy, accessible names and time strings. Use the locale's `Intl` formatters for numeric labels and lists. Dictionary meanings and readings come from the source catalog. The UI uses Inter with system fonts for Japanese text. Yomogi loads with the first model glyph for comparison, tracing or worksheet practice.

### What survives closing the page?

The account stores settings and progress in PostgreSQL. The browser stages pending changes in an account-specific draft before advancing. An open session can continue when disconnected, and the app uploads its draft when connectivity returns. Reopening requires the server. The writing canvas keeps strokes in memory for the current tab. The [sync notes](architecture.md#progress-and-synchronization) describe the two-copy conflict choice.

### Repeat the browser check

Install browsers with `npx playwright install webkit chromium`. Set up an isolated database with `node scripts/migrate.ts` and run `npm run dev -- --host 127.0.0.1 --port 5188` against it. Run `npm run test:browser` with `KANKEN_TEST_DATABASE_URL` set to that isolated database. The test creates separate learner accounts and covers sign-in, independent progress, offline edits, conflicts, handwriting and localization. Review [physical acceptance checks](ink.md) for Apple Pencil and finger behavior.
