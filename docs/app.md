# Frontend prototype

[Setup](../README.md) · [Study decisions](study.md) · [Hardware checks](ink.md)

The owner moved frontend prototyping ahead of PostgreSQL and sync. The immediate goal is to get from choosing a starting point to writing and rating the first character with minimal friction.

## Data milestone

The app and simulations share [retrieval and grading](../src/lib/retrieve.ts). The [catalog exporter](../scripts/catalog.ts) projects the temporary rankings, prompts and eligible word pool into a single local asset. It keeps the experimental 0.75 exponent and 10,000 cutoff. Character prompts use a short Vietnamese gloss where available and English otherwise. These automatic glosses and readings still need review. The catalog contains answers, so concealment during recall is a presentation rule.

## Onboarding milestone

Choose one of two local profiles in the upper right. Anyone using the same browser can switch profiles. These are separate practice histories, without authentication. Pick a starting grade by its examples, then set a daily allowance of 5, 10, 15 or 20 new characters. Grades 2–6 offer earlier-grade revision for the first session. The initial session starts directly in mixed mode. A new profile has no due partners, so it begins with individual prompts.

Return to **Hôm nay** to see progress and the next action. Open **Tùy chọn** to set the starting grade, change the goal or choose individual, compound or mixed practice for the next session. Compound mode explains missing partners and offers the switch back to mixed. Changing settings leaves the current queue intact.

## Session controls milestone

**Tùy chọn** sets the daily allowance per profile from 0 to 1,026 new kanji. Zero allows reviews only. **Học thêm hôm nay** adds N more slots for this local day. Repeated increases accumulate and expire at midnight. An active queue stays intact. The next session uses the new allowance. **Lượt ôn tiếp theo** shows hours and minutes remaining until the earliest future review.

The vertical toolbar on the right contains the previous character, stroke undo, clear, skip and permanent mastery controls. For a compound, reveal first to act on a specific character.

- **Để buổi sau** moves past this character without a grade. A due card stays due. A new character gets priority for the next available new slot, subject to mode eligibility.
- **Đã thuộc vĩnh viễn** requires confirmation. This profile stops receiving the character as a target, including inside compounds. The back arrow can undo the action in the current session.
- Neither action consumes a new slot or produces a memory rating. Other characters in the same word retain their independent results.

## Live pen settings and toolbar hints

Each new study session shows the toolbar labels on the right for two seconds. Pausing, resuming or changing cards leaves them hidden. Tap ⓘ in the upper right to restart the two-second hint.

The sliders icon in the right toolbar opens **Cài đặt bút** alongside practice. It moves below the writing area if there is too little horizontal space. **Độ mượt** changes the stroke outline and replays existing ink from the original samples. **Cỡ ngòi bút** adjusts the pen width on the study pad and the practice sheet. **Kích thước ô** scales both writing and reference squares together. The browser remembers these values across cards and sessions, like the tracing switch. On narrow screens the two equal squares wrap if they cannot fit alongside each other.

## Writing and grading milestone

**Xem đáp án** accepts a blank pad. Use **Hoàn tác** to undo strokes in drawing order across pads. **Dùng ngón tay** enables finger drawing alongside the pen. It starts off, including on iPhone, and stays local to this browser. The pad stores normalized points in memory, draws live ink separately and redraws completed strokes on resize.

On reveal choose **Cạnh nhau** for a separate reference or **Viết đè** to trace a faint Japanese glyph beneath the ink. This choice is local to the browser and persists across sessions and profiles. Alternate Hán Việt readings appear together. For multiple readings the prompt uses up to three KANJIDIC glosses because the first Vietnamese sense may belong to a different reading. For example, the first meaning supplied for 弁 describes a hat. The example word translation comes from JMdict. 畑 lacks Hán Việt, so its cue uses a dash.

Tap ○ for **Nhớ** to advance immediately. Tap × for **Không nhớ** to keep writing at the original pad size, then **Tiếp tục**. Practice strokes do not create additional grades. The last character saves the entire exercise. Use the right toolbar arrow during practice or the arrow on the summary to step back one character. It reopens the comparison with the original ink and removes the completed result before regrading. The next pad also keeps its ink. This works within the active session until a reload or profile change. The summary lets you expand missed characters without grading again.

## Optional handwriting practice

At the end of a session, each character graded ○ or × has a **Luyện chữ này** button. The white sheet contains five progressively lighter references in the top row and one reference followed by four empty cells in the second row. **Để buổi sau** and **Đã thuộc vĩnh viễn** do not generate practice rows.

Pinch to zoom from fit to 10× or use the magnifier buttons. Drag with two fingers to move the page. Tap the percentage to reset. Tap the dot to change the nib size. Undo follows drawing order across cells. Closing the sheet discards the temporary ink and returns to the same results. No review, word history, budget or schedule is written.

### What survives closing the page?

Each browser profile stores a queue, settings and completed attempts under its own localStorage key. An attempt and the reduced queue are written together. Reloading restores the queue via **Hôm nay**. Partial word selections and pending practice survive reload. Ink disappears. Replay derives FSRS cards, word history and band evidence. The remaining daily allowance counts first ratings since local midnight. Reviews are scheduled separately. A stale snapshot check catches sequential edits from another tab. Use one tab per learner because concurrent writes are not transactional.

Progress is disposable. Clearing browser storage removes it. There is no server backup, offline reload guarantee, login, dictionary browser or cross-device sync. Avoid changing the catalog during a session. The next production milestone must address these limits and measure replay time for larger histories. The current retrieval experiment treats reviews in a later session as delayed even on the same day. Validate this before tuning band adaptation.

### Repeat the browser check

With `npm run dev` running on localhost port 5173, run `npx playwright install webkit chromium` once and `npm run test:browser`. The test uses an isolated browser context. It exercises onboarding, tapping, undo, a drawn stroke, reveal, reload, profile switching and a simulated due pair for 学校. Chromium also simulates overlapping touch and pen contacts, a missed initial pointer event and stylus-only touch events. See [physical acceptance checks](ink.md) for Pencil pressure, palm rejection, rotation and lag. WebKit emulation cannot verify these.
