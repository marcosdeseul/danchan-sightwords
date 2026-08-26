# Sight Words development guide

A React and Express reading game built for one child. It runs on a developer
machine. There is no hosted environment, and nothing in this repository deploys
anywhere.

## Status

Production hosting was retired on 2026-08-26. `https://words.marcokwak.com` is
permanently offline and its database was discarded. The UTM VM, the Alpacon
release pipeline, the systemd deploy and backup units, the image-archive
scripts, and the `Deploy production` CI job were all removed.

The runbooks under `docs/` that describe that environment are kept for
reference and are each marked retired. Do not follow them as instructions, and
do not reintroduce deployment, VM, tunnel, or hosting automation without a new
explicit decision from the repository owner.

## Layout

- `src/` — React client built by Vite. `src/app/` holds the shell and screens;
  `src/game/` and `src/phraseForest/` hold the two game systems.
- `server/` — Express API in CommonJS: `auth.js`, `content.js`, `progress.js`,
  `phrase-content.js`, `phrase-advanced-content.js`, `release.js`, `db.js`.
  It also serves the built client from `dist/`.
- `db/migrations/` — PostgreSQL schema applied by `npm run migrate`.
- `test/` — backend `node:test` suites (`*.test.js`), Playwright app specs in
  `test/e2e/`, Storybook specs in `test/storybook/`.
- `src/**/*.test.{ts,tsx}` — frontend tests run by Vitest.
- `docs/` — the reading-game master plan and the Phrase Forest stage plans are
  the live design record; content changes must follow them. The remaining docs
  are retired infrastructure history.

## Run it locally

```bash
docker compose up -d postgres          # PostgreSQL on 127.0.0.1:5432
npm ci
set -a && . ./.env.example && set +a   # the server does not auto-load .env
npm run migrate
npm run dev                            # API on 4173, Vite on 5173
npm run storybook                      # Storybook on 6006
```

There is no `dotenv` dependency and `server/db.js` reads `process.env.DATABASE_URL`
directly, so the environment must be exported into the shell as shown above.

## Checks before finishing a change

```bash
npm run lint
npm run coverage
npm run test:e2e
npm run test:storybook
npm run build:storybook
npm run build
```

These are the same steps the required `Test and build` CI job runs.

## Rules

- Keep `server/auth.js`, `server/content.js`, and `server/progress.js` at 100%
  line, branch, and function coverage.
- Keep the files listed in `vitest.config.mts` at 100% frontend coverage.
- Keep every file under the 500-logical-line ESLint limit in `eslint.config.mjs`.
- Never commit secrets or real player data.
