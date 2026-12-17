# Web app and offline review

[Docs](README.md) · [Handwriting](ink.md) · [Dictionary](dictionary.md)

Use **SvelteKit with TypeScript**, plain CSS and a single [Node deployment](https://svelte.dev/docs/kit/adapter-node). Serve a generic shell that can boot offline. Hydrate the review controls and load the pad on the review route. A small imperative canvas module owns the high-frequency pen input. Svelte handles card changes, controls and layout.

Host the Node app behind HTTPS on the NAS and use its existing PostgreSQL instance. Separate shared dictionary tables from private learner tables. Reuse the Node.js TypeScript importer from the temporary dataset to populate the validated production schema. Publish versioned JSON chunks from the validated dataset for local lookup. Use system Japanese fonts with lang="ja" and check glyph forms on both Apple devices.

## Account and storage

Deploy the Node adapter and use the shared PostgreSQL server through the configured connection URL. Keep the application tables in the `kanken` schema. Follow the [Portainer and migration runbook](deploy.md).

Operators provision accounts by username. Passwords are hashed with Argon2id. Login creates an opaque 30-day session whose token hash lives in PostgreSQL. The cookie is HttpOnly and Secure on HTTPS. Every progress request verifies the session and the account ID from the loaded page. This catches a stale tab after the browser changes accounts.

## Progress and synchronization

Store settings, the active queue, partial grades and study events in one JSONB document per account. A primary-key lookup reads the whole document. A revision check atomically replaces it. The browser reuses the same retrieval and FSRS replay code for immediate feedback. This layout suits the first two users and their modest histories. Measure snapshot size and replay time before scaling.

Each local edit commits the account's draft to browser storage before the screen advances. A write carries a unique ID and the base revision. Repeating the last acknowledged write ID is safe if the response was lost. A revision mismatch shows both timestamps. Users can take the server copy or send their local copy against the displayed server revision. If the server changes again meanwhile, the app asks again.

Sync uses an indeterminate bar while a request is active. The app distinguishes authentication, network, persistence, request validation and server errors. Sign-out waits for pending progress. Use one active tab per account on each browser. Device preferences remain local.

An open session can finish offline with its loaded catalog. The next online launch can recover a pending draft for the same account. A service worker and offline cold launch remain future work.

## Performance checks

Measure cold sign-in, reveal latency and long frames while writing on both Apple devices. Record snapshot size and upload cost as histories grow.
