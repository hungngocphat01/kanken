# Development

Use Node 24, npm, unzip and a reachable development PostgreSQL database. The source archives live in `dicts/`. Catalog and intermediate files are generated locally and ignored by Git.

```sh
npm ci
npm run catalog
export DATABASE_URL='postgresql://USER@127.0.0.1/KANKEN_DEV_DB'
node scripts/migrate.ts
node scripts/account.ts USERNAME
npm run dev
```

Sign in at http://localhost:5173. Run `npm run check`, `npm test` and `npm run build` after generating the catalog. See [isolated browser checks](app.md#repeat-the-browser-check) and the [deployment guide](deploy.md).
