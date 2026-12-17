# Kanken

Kanken helps Vietnamese learners who can read Japanese recall how to write kanji. The first two users each practice on an iPad with Apple Pencil and an iPhone with a finger. Each has an independent schedule.

**Start with the [development roadmap and handoff](handoff.md).** The [frontend refinement](app.md#frontend-refinement) now takes priority. See [NAS deployment](deploy.md) for the account and sync release.

| Question | Read |
| --- | --- |
| How do I run the experiments and inspect results? | [Prototype milestones](../kakencore/README.md) |
| What does the prototype measure? | [Core prototype scope](prototype.md) |
| What does the learner see, from sign-in to grading? | [User stories and screens](study.md) |
| How should writing feel on each device? | [Writing pad and device checks](ink.md) |
| How do I deploy or update the NAS stack? | [Portainer, Caddy and migrations](deploy.md) |
| What runs locally and what runs on the NAS? | [Architecture and sync](architecture.md) |
| How do word frequencies and writing recall shape the queue? | [New-card selection](selection.md) |
| How do the Yomitan archives become searchable entries? | [Dictionary build](dictionary.md) |

## Agreed scope

- Vietnamese UI, manually created accounts, regular validation and separate progress from day one.
- Index of 1,026 elementary kanji (grades 1–6), starting grade selection and optional lower-level review. Search the whole index independently of study preferences.
- Try from memory first. Show Hán Việt, Vietnamese or English meaning and a typical word in hiragana. Reveal even when blank, compare side by side and grade each character independently as remembered or forgotten. Word practice shares the same kanji schedules and records word history.
- Smooth pen for the first version. Use SvelteKit, TypeScript, Canvas 2D, perfect-freehand and ts-fsrs for intervals only.
- PostgreSQL on the NAS. Cache heavily on device. Finish a downloaded session offline and sync later.

## Decisions still open

Use the supplied archives to evaluate the proposed popularity formula, band boundaries and adaptive quotas on real data. Implementation details in the linked notes, including the conflict resolution UI and import tooling, are proposed defaults.
