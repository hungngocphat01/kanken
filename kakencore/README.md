# Kanken retrieval prototype

[Checkpoint 1 · data and rankings](rankings.md) · [Checkpoint 2 · sessions](sessions.md) · [Product scope](../docs/prototype.md)

Run from the workspace root with Node 24.22.3, npm and unzip. The temporary folder has no package manifest, lockfile or TypeScript configuration. The local dependency install is disposable. Source code and useful tests will move into the parent project.

```sh
npm install --prefix kakencore --no-save --no-package-lock --ignore-scripts ts-fsrs@6.0.1 typescript@5.9.3 @types/node@24 prettier@3.6.2
node kakencore/index.ts
node kakencore/rank.ts
node kakencore/simulate.ts
node --test kakencore/core.test.ts
kakencore/node_modules/.bin/tsc --noEmit --strict --target esnext --module esnext --moduleResolution bundler --skipLibCheck --allowImportingTsExtensions --typeRoots kakencore/node_modules/@types kakencore/*.ts
```

The last command checks the prototype using ES modules and skips dependency declarations because ts-fsrs references Temporal types. Each run writes local JSON under data/. Rebuild in order when dictionaries change. The source ZIPs live in ../dicts relative to this folder.

| Question | Generated file |
| --- | --- |
| What joined and what was missing? | audit.json, characters.json, words.json |
| Which words drive a character's rank? | ranking-0.75-01.json, where 0 is JPDB and 1 is Netflix |
| Which exercises are available? | prompts.json and pool.json |
| How do scoring methods compare? | comparison.json |
| Which exercises would the learner see? | sample-10000-mixed.json and corresponding individual and compound files |
| How do outcomes affect the next session? | runs.json, partial.json and recovery-true-true.json (history enabled, same-band substitution enabled) |

Inspect a short sample from the workspace root:

```sh
node -e "console.table(require('./kakencore/data/sample-10000-mixed.json').exercises.slice(0,8).map(e=>[e.word,e.compound.reading,e.reason]))"
```
