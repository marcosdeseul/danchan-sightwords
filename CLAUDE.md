# Sight Words agent guidance

This is a local-only project. Production hosting was retired on 2026-08-26:
`https://words.marcokwak.com` is offline for good, its data was discarded, and
the UTM/Alpacon deployment pipeline was removed from this repository. There is
nothing to deploy. Do not add deployment, VM, tunnel, image-archive, or hosting
automation.

The UTM and Alpacon runbooks under `docs/` are retained as history and are each
marked retired. Read them for background only; they describe infrastructure
that no longer exists.

Read [AGENTS.md](AGENTS.md) for the layout, local run instructions, and rules.

Before finishing any change, run the same steps the required `Test and build`
CI job runs:

```bash
npm run lint
npm run coverage
npm run test:e2e
npm run test:storybook
npm run build:storybook
npm run build
```

`npm run coverage` enforces 100% backend coverage for `server/auth.js`,
`server/content.js`, and `server/progress.js`, plus 100% frontend coverage for
the files listed in `vitest.config.mts`. `npm run lint` enforces a 500
logical-line limit on `src/**/*.{ts,tsx}` and `server/**/*.js`.
