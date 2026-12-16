# Frontend prototype

[Setup](../README.md) · [Study decisions](study.md) · [Hardware checks](ink.md)

The owner moved frontend prototyping ahead of PostgreSQL and sync. The immediate goal is to get from choosing a starting point to writing and rating the first character with minimal friction.

## Data milestone

The app and simulations share [retrieval and grading](../src/lib/retrieve.ts). The [catalog exporter](../scripts/catalog.ts) projects the temporary rankings, prompts and eligible word pool into a single local asset. It keeps the experimental 0.75 exponent and 10,000 cutoff. Character prompts use a short Vietnamese gloss where available and English otherwise. These automatic glosses and readings still need review. The catalog contains answers, so concealment during recall is a presentation rule.

## Onboarding milestone

Choose one of two local profiles in the upper right. Anyone using the same browser can switch profiles. These are separate practice histories, without authentication. Pick a starting grade by its examples, then set a daily allowance of 5, 10, 15 or 20 new characters. Grades 2–6 offer earlier-grade revision for the first session. The initial session starts directly in mixed mode. A new profile has no due partners, so it begins with individual prompts.

Return to **Hôm nay** to resume, change the goal, or choose between individual, compound and mixed practice for the next session. Compound mode explains missing partners and offers the switch back to mixed. Changing settings leaves the current queue intact.

## Writing and grading milestone

**Xem đáp án** accepts a blank pad. Use **Hoàn tác** to undo strokes in drawing order across pads. **Dùng ngón tay** enables finger drawing alongside the pen. It starts off, including on iPhone, and stays local to this browser. The pad stores normalized points in memory, draws live ink separately and redraws completed strokes on resize.

On reveal compare each square with the Japanese glyph next to it. Alternate Hán Việt readings appear together. For multiple readings the prompt uses up to three KANJIDIC glosses because the first Vietnamese sense may belong to a different reading. For example, the first meaning supplied for 弁 describes a hat. The example word translation comes from JMdict. 畑 lacks Hán Việt, so its cue uses a dash.

Tap ○ for **Nhớ** or × for **Không nhớ** to advance immediately. The last character saves the entire exercise. Use the top-left arrow during practice or on the summary to step back one character. It reopens the comparison with the original ink and removes the completed result before regrading. The next pad also keeps its ink. This works within the active session until a reload or profile change. The summary lets you expand missed characters without grading again.

### What survives closing the page?

Each browser profile stores a queue, settings and completed attempts under its own localStorage key. An attempt and the reduced queue are written together. Reloading restores the queue via **Hôm nay**. Ink and unsubmitted selections disappear. Replay derives FSRS cards, word history and band evidence. The remaining daily allowance counts first ratings since local midnight. Reviews are scheduled separately. A stale snapshot check catches sequential edits from another tab. Use one tab per learner because concurrent writes are not transactional.

Progress is disposable. Clearing browser storage removes it. There is no server backup, offline reload guarantee, login, dictionary browser or cross-device sync. Avoid changing the catalog during a session. The next production milestone must address these limits and measure replay time for larger histories. The current retrieval experiment treats reviews in a later session as delayed even on the same day. Validate this before tuning band adaptation.

### Repeat the browser check

With `npm run dev` running on localhost port 5173, run `npx playwright install webkit chromium` once and `npm run test:browser`. The test uses an isolated browser context. It exercises onboarding, tapping, undo, a drawn stroke, reveal, reload, profile switching and a simulated due pair for 学校. Chromium also simulates overlapping touch and pen contacts, a missed initial pointer event and stylus-only touch events. See [physical acceptance checks](ink.md) for Pencil pressure, palm rejection, rotation and lag. WebKit emulation cannot verify these.
