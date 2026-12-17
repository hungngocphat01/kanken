# Kanken

Vietnamese handwriting practice for Japanese readers. See the [app walkthrough](docs/app.md), [product notes](docs/README.md) and [NAS deployment runbook](docs/deploy.md).

Use Node 24, npm, unzip and PostgreSQL. The [source archives](docs/dictionary.md) are in `dicts/`. Generate the local catalog from these archives before building.

```sh
npm ci
npm run catalog
export DATABASE_URL=postgres://USER@127.0.0.1/KANKEN_DEV_DB
node scripts/migrate.ts
node scripts/account.ts USERNAME
npm run dev
```

Enter the password when prompted. The [runbook](docs/deploy.md) shows how to run the same command in the Kanken server container. Sign in at http://localhost:5173 with that username. Production sign-in requires HTTPS.

Run `npm test`, `npm run check` and `npm run build` after generating data. Use an isolated database for the [browser checks](docs/app.md#repeat-the-browser-check).
