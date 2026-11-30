# storva

A personal, offline-first gym workout tracker, installed as a PWA on Android.

## Quest Brief
See [`docs/quest-brief.md`](docs/quest-brief.md). Planned features are listed
in [`docs/feature-backlog.md`](docs/feature-backlog.md).

## Getting started
Prerequisites: Node.js 24 or newer, npm.

```sh
npm install
npm run dev
```

Then open http://localhost:3000. No environment variables are required (see
[`.env.example`](.env.example)). The service worker is only built by
`npm run build`, so offline behaviour is checked with
`npm run build && npm run start`, not with `npm run dev`.

## Available scripts
| Script | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build (`next build`), then the service worker (`serwist build`) |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run format` / `npm run format:check` | Prettier write / check |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest, single run |
| `npm run test:coverage` | Vitest with coverage (80% line threshold on `/lib`) |

## Deployment
Deployed on Vercel. Production URL: not yet deployed. Every pull request gets
its own Vercel preview deployment.

## Architecture notes
See [`docs/architecture.md`](docs/architecture.md) and the decision records in
[`docs/adr/`](docs/adr/).

## Accessibility
See [`docs/accessibility.md`](docs/accessibility.md).
