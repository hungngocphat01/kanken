# Web app and offline review

[Docs](README.md) · [Handwriting](ink.md) · [Dictionary](dictionary.md)

Use **SvelteKit with TypeScript**, plain CSS and a single [Node deployment](https://svelte.dev/docs/kit/adapter-node). Serve a generic shell that can boot offline. Hydrate the review controls and load the pad on the review route. A small imperative canvas module owns the high-frequency pen input. Svelte handles card changes, controls and layout.

Host the Node app behind HTTPS on the NAS and use its existing PostgreSQL instance. Separate shared dictionary tables from private learner tables. Reuse the Node.js TypeScript importer from the temporary dataset to populate the validated production schema. Publish versioned JSON chunks from the validated dataset for local lookup. Use system Japanese fonts with lang="ja" and check glyph forms on both Apple devices.

## Local speed on iOS

Support Safari and Home Screen launch on iPhone and iPad. A [service worker](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API) caches the generic app shell, hashed assets and icons. Exclude authenticated HTML, session endpoints and private responses from the shared HTTP cache. Use IndexedDB for indexed dictionary records, the active queue and account-specific state.

Render the first batch before downloading the full dictionary. Fetch a version manifest and populate local search indexes in the background. Validate chunk completeness before switching the active version. Keep the last usable version if an update fails. During warm use, resolve prompts, answers and common lookups locally.

Request persistent storage where supported. Treat it as best effort under [WebKit storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/). Rebuild a missing cache from the NAS after authentication. Keep the origin stable across devices and launches. Each installation warms its own cache.

## Account boundary

An operator creates accounts manually through a local command calling the same validation and password hashing service as password changes. Provide sign-in, sign-out and password change. Omit public signup. Store password hashes using Argon2id. Use opaque server sessions with secure HttpOnly SameSite cookies over HTTPS. Validate submitted fields and session ownership on the server for every write. Derive the learner from the session. Scope settings, queue, history and progress queries to that learner. Clear private client state at sign-out.

## Download, grade and sync

Use [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) for intervals only. Share the same pinned library, parameters and scheduling function across client and server. Start with default parameters and deterministic scheduling. Persist full card state per learner and character, a revision and a review log. Store timestamps in UTC.

1. Start a session online. Download its ordered cards, prompts, references, word details, scheduler states, revisions and scheduling configuration. Mark the session available offline only after all required data and the shell are cached. Resume from IndexedDB after closing and reopening offline. Starting another session requires connectivity.
2. Group character events under one attempt ID. For word practice include the word identity and save the whole attempt atomically on device. On grading, use one IndexedDB transaction to save a unique event ID, account, session, character, prior revision, rating and review time together with the updated local card and cursor. Advance after local commit. If writing fails, keep the attempt visible and allow retry.
3. Show the number of unsynced ratings, including after finishing. Flush in order on launch, foreground, reconnect and manual retry. If authentication expires, require the same account to sign in before upload. Block sign-out with pending events until synced. Keep private caches isolated by account.
4. On the NAS, authenticate and validate session membership, rating, timestamp and revision. Within one PostgreSQL transaction lock the learner's affected cards in stable order and apply the attempt atomically, check for a previously applied event ID before checking revision, replay the interval calculation at review time and commit the log and state together. Enforce a unique event ID per learner. A lost response can be retried safely.
5. Remove acknowledged events locally. For a conflicting review from another device, preserve the event and flag it for resolution. The proposed first version lets the learner explicitly accept the server schedule and discard the conflicting local change. Never overwrite newer progress silently.

Offline completion depends on local storage until sync. A device clearing site data can lose unsynced ratings. Show pending status until the NAS acknowledges them.

## Performance checks

Measure cold sign-in to usable review, reveal latency and long frames while writing on both devices. Reveal should work from the loaded card. Inspect the network trace for dictionary downloads and per-stroke requests. Check that changing cards releases the previous canvas buffers.
