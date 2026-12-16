# Kanken

Vietnamese handwriting practice for Japanese readers. See [the app walkthrough](docs/app.md) and [product notes](docs/README.md).

Use Node 24, npm and unzip. Place the [supplied archives](docs/dictionary.md) in `dicts/`. Keep archives and generated data private.

```sh
npm ci
npm run catalog
npm run dev
```

Rebuild the catalog when sources or ranking change. Run `npm test`, `npm run check` and `npm run build` after generating data. This is a local prototype. Keep it on a trusted device.

Open http://localhost:5173 in your browser. Use **Hồ sơ 1** or **Hồ sơ 2**. Each stores its own practice on this browser only. For simulated device checks see [browser verification](docs/app.md#repeat-the-browser-check).
