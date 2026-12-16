# Working on Kanken

Read [the scope](docs/README.md) and [implementation handoff](docs/handoff.md) first. Follow the user's current milestone. Keep the linked documents aligned with decisions as they change.

- Follow the [development order](docs/handoff.md). Prototype the data and core in TypeScript on Node.js with a temporary schema. Validate bands and suggestions before finalizing PostgreSQL. Prototype onboarding and study now. Verify schema performance, safe updates and sync before production integration.
- Use SvelteKit and TypeScript, Canvas 2D with perfect-freehand, ts-fsrs for intervals and PostgreSQL on the NAS. Write learner-facing UI in Vietnamese.
- Preserve self-assessment. Keep the answer hidden through recall and allow a blank attempt. Keep drawing local and responsive.
- Limit the character index to the 1,026 Jōyō kanji in elementary grades 1–6. Use KANJIDIC school grade for browsing and initial placement, then adapt across popularity bands. Follow [selection rules](docs/selection.md). Keep proposed parameters distinct from agreed behavior. Inspect the supplied archives before implementing source-specific parsing.
- Provision accounts manually through validated application logic. Keep registration closed. Scope private data and cached progress by account. Protect unsynced ratings during retries, logout and upgrades.
- Add focused behavior tests when changing grading, sync, account isolation or imports. Verify through the relevant entry point. Report exact commands and outcomes. Distinguish simulated layouts from physical iPad Pencil and iPhone finger checks.
- Keep work within the requested scope. Ask before changing an agreed product decision.
