# storva

A personal, offline-first gym workout tracker, installed as a PWA on Android.

As of the latest deploy, it can:

- install from Chrome on Android and run fully offline once opened online,
  with a banner when a new version is ready and a warning when the browser has
  not granted persistent storage (`/settings` shows the storage status);
- manage an exercise library: each exercise is load-based (kg and reps) or
  duration-based, with defaults that pre-fill every session using it, and
  is linked to the muscle groups it trains (shown on `/exercises`);
- manage muscle groups on `/settings/muscle-groups` (reached from
  `/settings`): eleven default groups to add, rename and delete; a group
  an exercise uses cannot be deleted;
- build workouts from those exercises, in order, with a number of sets each;
  Home and `/workouts` show each workout's exercise count, and `/workouts`
  shows one badge per exercise;
- archive and unarchive workouts, so old ones stop piling up in Home's Start
  list;
- run a workout set by set and resume one left in progress: a progress bar
  fills as sets are marked done, the current exercise stands out and the
  screen moves to the next one when it is done; sets show as text, with a
  pencil to edit them, and each set's `Done` is an icon toggle beside its
  pencil; each exercise shows its rest as read-only text, changed only in
  Edit exercise; on `Finish`, each exercise's load and rep (or duration)
  defaults move up to the best done set, while its rest default stays as it
  was (a corrupt stored rest value is repaired);
- time rests during a session: a rest timer with a countdown, a beep when it
  reaches zero (while the app is in the foreground) and the screen kept awake
  while it runs, with a notice when the browser does not support or refuses
  that;
- list finished workouts in `History`, 20 per page with links to older and
  newer pages, open one to see every set as actually done and how long it
  took, and delete an entry;
- show progress on `/progress` (linked from Home): workouts done in the last
  4 weeks, overall and per muscle group, and each group's average load
  increase over the last 12 weeks, as text and numbers;
- export the data to a JSON file from the Backup section of `/settings`
  (damaged records are listed and left out), and import a backup, which
  replaces everything after a confirmation;
- remind you on Home to export finished workouts not yet backed up, with
  `Later` to put it off;
- show a damaged exercise, workout, history entry or muscle group as
  unreadable and let you delete it, instead of breaking the screen.

Screens use a warm palette with one accent colour per area, and icons on
navigation, main actions and list rows. Everything is stored on the device.
Features still planned are in the backlog linked below.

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
| `npm run lint:deps` | Module boundaries and circular imports (dependency-cruiser) |
| `npm run format` / `npm run format:check` | Prettier write / check |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest, single run |
| `npm run test:coverage` | Vitest with coverage (line threshold on `/lib`, which only goes up) |
| `npm run check:ci` | The commands CI blocks on, all run, with each exit status (over 4 minutes) |

A pre-commit hook runs ESLint and `prettier --check` on the staged files, and a
pre-push hook runs the full suite (about 3 minutes). `check:ci` saves each
command's output outside the repository and prints the path; do not run it while
`npm run dev` is running, as both may write to `.next/`. It can also rewrite
`vitest.config.mts` when coverage passes a whole point.

On Windows, the suite fails if Node sees the project on a lowercase drive letter
(every file: "vitest is imported directly"). `node -p "process.cwd()"` shows
which case it sees. If it is lowercase, use PowerShell and go to the project by
its uppercase path. Git Bash has shown both cases; the cause is unknown.

## Deployment
Production: https://storva-jet.vercel.app

Vercel deploys through its Git integration: `main` goes to production, every
pull request gets its own preview deployment, and a rollback is done by
promoting an earlier deployment in Vercel. A production deployment is staged
first, and a Lighthouse accessibility audit of it must pass before it is
promoted (procedure: `docs/architecture.md`, section 7). A deploy or a rollback reaches an
installed phone only after the service worker's update cycle
([`docs/architecture.md`](docs/architecture.md), section 2.1).

- The Vercel project sets `NEXT_ENABLE_ADAPTER=0` as a stopgap until the
  service worker is generated inside `next build` (backlog entry
  `service-worker-in-next-build`).
- `/api/health` exists for an uptime monitor, but no monitor polls it yet.

## Architecture notes
See [`docs/architecture.md`](docs/architecture.md), the decision records in
[`docs/adr/`](docs/adr/), and [`docs/codemap.md`](docs/codemap.md) for where
each module and feature lives.

## Accessibility
See [`docs/accessibility.md`](docs/accessibility.md).
