# Architecture — storva

Written by Loremaster (Architect) at `/quest-embark`, after Herald's Checkpoint approved
`docs/quest-brief.md` (location: AI/Agents Guild, "Standard agent output locations"). The
design came before any Feature Brief. Stale parts were updated at the `/quest-adopt` upgrades
to Guilds 0.1.33, 0.1.35 (2026-12-03) and 0.1.40 (2026-12-05). This file holds the current
design only: modules and each feature's files are in `docs/codemap.md`, confirmed decisions
with their context and alternatives are ADRs in `docs/adr/`, deviations found later are in
`docs/conformance.md`, and CI detail is in `.github/workflows/`.

Per the Architecture Guild's "Extensibility over premature optimization at `/quest-embark`",
a decision that may need another look once a backlog entry is forged is marked
**[REVISIT: <backlog entry>]** and listed again in section 10. Choices that deviated from
Guild defaults when they were made are in section 9, with their status today.

## 1. Shape of the system

storva is a static, client-only, offline-first Progressive Web App:

- **Vercel serves the app shell and nothing else.** HTML, JS, CSS, icons, the web app
  manifest and the service worker come from Vercel. Vercel stores no user data and the app
  sends no user data anywhere.
- **All data lives on the device** in the browser's IndexedDB, under the app's own origin.
- **The service worker** precaches the whole app shell. After the first online visit, every
  route works in airplane mode.
- **The only server-side code** is `/api/health` (Monitoring Guild), for an external uptime
  monitor (not set up yet); the app never calls it and the service worker never caches it.

No backend, database server, authentication or third-party traffic (Quest Brief, Scope / Out of
scope; criteria 8 and 9).

## 2. Stack

- **Framework:** Next.js (App Router) + TypeScript, `strict: true`. Architecture Guild default.
- **Deploy:** Vercel, committed `vercel.json` with `{"framework": "nextjs"}`. Ops/Infra default.
- **Offline / installability:** service worker built with **Serwist** (`@serwist/next` +
  `serwist`); manifest via Next's `app/manifest.ts`. Architecture, annex `offline-pwa.md` (2.1).
- **Local persistence:** **IndexedDB via Dexie**. Data Guild, annex
  `client-side-persistence.md` (section 4; open points in `docs/feature-backlog.md`).
- **Validation:** Zod, for form input, import files, and as the source of persisted record
  types. Security Guild default.
- **State management:** no library. React state plus Dexie live queries; session drafts live
  outside React state (ADR 0005). The Architecture Guild leaves this open; none is needed.
- **Tests:** Vitest + Testing Library + `vitest-axe`; `fake-indexeddb` (dev only) for `/lib/db`
  tests. Testing/QA Guild default, plus one dev dependency (section 7).
- **Lint / format:** `eslint-config-next` + `eslint-config-prettier`, the Guild Prettier
  config, `dependency-cruiser` (section 7). Code Style Guild default.
- **Analytics / Speed Insights:** **not installed**. Monitoring Guild, "Metrics" exception (8).

The default stack still fits: **no stack deviation** (why, and the alternatives: ADR 0006).

### 2.1 How Next.js is used in an offline, client-only app
Structural rules from the offline requirement (context and alternatives: ADR 0006). Rules 1
and 3 are also Guild rules (annex `offline-pwa.md`).

1. **Every route is static.** No dynamic segments (`[id]`) for user data: IDs are created on
   the device. Detail and edit screens read the record ID from the query string (for example
   `/exercises/edit?id=…`); `useSearchParams` sits behind a `<Suspense>` boundary so every
   page can still be prerendered at build time.
2. **Server Components render the shell. Client Components handle the data.** Root layout,
   page frames and static headings stay Server Components. Anything that touches IndexedDB,
   Wake Lock or Web Audio is marked `"use client"`: most interactive views, as expected here.
3. **Service worker.** Serwist precaches the build output plus every route's prerendered HTML
   and RSC payload (ADR 0003). Client-side navigation and normal reloads work offline (a force
   reload bypasses the service worker by design). `/api/*` is excluded from all caching. No
   automatic `skipWaiting()`: the app shows an "Update ready, reload" prompt, never while a
   workout session is in progress. `sw.js` is served with `no-cache` (reasons: ADR 0006).
4. **Network guard for criterion 8.** `Content-Security-Policy: connect-src 'self'` (in
   `next.config` headers, with other restrictive directives and security headers) makes the
   browser block any request to another origin. `script-src` stays open: a strict one needs
   per-request nonces, which breaks offline prerendering. The Security Guild lists CSP as out
   of scope, so this is a Quest-specific judgment call.

Serwist runs in configurator mode (`serwist build` after `next build`), so the default
Turbopack build works. If a Next.js or Serwist upgrade breaks offline navigation, the fallback
is a **single static route** (`/`) with client-side view switching; only `/app` changes. The
offline check (annex `offline-pwa.md`) runs again after any such upgrade.

## 3. Folder structure

The Architecture Guild default (`/app`, `/components`, `/lib`, `/hooks`, `/testing`, co-located
tests) plus the UX/Frontend Guild's `/styles/tokens.ts`. Modules, responsibilities, dependencies,
entry points and each feature's main files are in `docs/codemap.md`. Outside the modules: `/public`
holds icons (incl. maskable) and static assets; `/docs` holds the Brief, backlog, this file, the
codemap, conformance, Feature Briefs (`features/`), `accessibility.md` and ADRs (`adr/`).

**Not built yet:** export/import on `settings/`; recent sessions and the backup
reminder on Home; `/lib/backup` (export envelope, import parsing and validation, export-format
migrations).

- **`/hooks`.** Hooks import React, so the Architecture Guild forbids them in `/lib`; they are
  not components either (Code Style: one component per file, PascalCase). They stay thin: they
  call `/lib` and hold no business rules (Guild, "Folder structure").
- **`/lib/db` and `/lib/platform` are data-access/adapter code inside `/lib`**, as the Guild allows.
  Both are tested at the true external boundary (`fake-indexeddb`; stubbed `navigator.wakeLock`,
  `AudioContext`, `navigator.storage`) and count toward the `/lib` coverage threshold (section 7).
- **`/lib` is larger than usual.** Almost all behaviour (default write-back, set editing,
  validation, import/export, migrations, timer arithmetic) is pure logic; `/app` and
  `/components` should only wire and render. Every `/lib` function that depends on time takes `now`
  as a parameter (Testing/QA Guild, "Deterministic").
- **`components/`, `lib/domain/` and `lib/db/` are flat**, not split by feature. Each has more
  than 20 source files, so the codemap lists each feature's main files (Architecture annex
  `codemap.md`, "Features").
- **No `mocks/` or `docs/integration-contract.md`:** Herald's intake flagged no external
  dependency, and the Brief excludes all external services.

## 4. Persistence

### 4.1 Decision
storva **needs persistence**: exercises, workouts, defaults and history must survive restarts
(criterion 3), so the Data Guild applies. **IndexedDB on the device, through Dexie, instead of
Vercel Postgres + Prisma**, because the Brief rules out a backend: all data stays on the device,
everything works offline, also after a restart in airplane mode (criteria 2 and 3), and requests
go only to the own origin, none while offline (criterion 8). A server database satisfies none of
these. The Data annex `client-side-persistence.md` (written later) covers it. Context and the
rejected alternatives (localStorage, raw IndexedDB or `idb`, SQLite-WASM over OPFS): ADR 0001.
**Dexie**, in one sentence (Security Guild): declared, versioned schema upgrades, atomic
multi-store transactions and live queries with little code, covering the Brief's migration
and atomic-import needs. `hooks/useLiveQuery.ts` wraps Dexie's `liveQuery`;
`dexie-react-hooks` is not used.

### 4.2 How each Data Guild rule maps
The annex's on-device equivalents apply; the reasons for engine, names and timestamps: ADR 0001.

- **Migrations:** Dexie's version history in `/lib/db` is the committed history: append-only,
  forward-only, a shipped `version(n)` block never edited, each upgrade tested from *n* to *n+1*.
  They run on the device; the CI analogue is the upgrade tests in the normal unit-test job.
- **Rollback safety:** older code meeting a newer DB (for example after a Vercel rollback)
  detects it itself before and after opening (ADR 0004), shows a blocking "your data was
  written by a newer version of storva, reconnect to update" message, and never crashes,
  writes or downgrades. Schema changes prefer additive steps (new optional fields or stores) so
  older code keeps working where possible.
- **Naming:** stores are plural `snake_case` (`exercises`, `workouts`, `workout_sessions`, `muscle_groups`, `meta`);
  fields are camelCase. IDs: `crypto.randomUUID()` (secure contexts only; the app is HTTPS-only).
- **Timestamps:** every record but `meta` has `createdAt`/`updatedAt` (ISO 8601), set by Dexie
  `creating`/`updating` hooks in `/lib/db`, never at call sites (one exception, open:
  `session-timestamps-from-hooks` in the backlog).
- **Backup:** no provider, so no PITR: JSON export/import (4.5) plus `persist()` (4.4), per the
  Brief. **Not applicable:** a DB healthcheck (the server has no database), a connection string.

### 4.3 Data model (structural level)
Fields named here are structural commitments; validation ranges, optional fields and UI
semantics belong to each Feature Brief. Every persisted shape is defined once as a Zod schema
in `/lib/domain`; TypeScript types are inferred from it and the same schemas validate form
input and imported files: the single source of truth for a valid record. The reasons
(embedding, snapshots, indexes, write timing): ADR 0010.

**`exercises`**
- `id`, `name`, `createdAt`, `updatedAt`, `defaultRestSec`
- `measurement`, a **discriminated union on `kind`**: `{ kind: "load", defaultLoadKg,
  defaultReps }` or `{ kind: "duration", defaultDurationSec }`. Units are in field names
  (`Kg`, `Sec`); durations are integer seconds. Only these two kinds exist in v1.

**`workouts`**
- `id`, `name`, `createdAt`, `updatedAt`
- `items`: an **ordered array embedded in the record**, each `{ id, exerciseId, plannedSets }`
  (`plannedSets` added by `workout-management`).

**`workout_sessions`** (history plus the in-progress session)
- `id`, `status: "in-progress" | "finished"`, `startedAt`, `finishedAt?`, `finishedBy?`
  (`workout-history`; optional, so older records stay valid), `createdAt`, `updatedAt`;
  `workoutId`, which **may dangle**; `workoutName`, a **snapshot** at start.
- `exercises`, an ordered array of `{ exerciseId, exerciseName (snapshot), measurementKind
  (snapshot), restSec, plannedSets (snapshot), done, sets[] }`.
- Each set is a discriminated union matching the exercise kind, with its own UUID: `{ id, kind:
  "load", loadKg, reps, done }` or `{ id, kind: "duration", durationSec, done }`.
- Indexes: `exerciseIds` (multiEntry) and `startedAt`.
- **The in-progress session is persisted as it is edited.** Actions are written at once; a
  typed value on blur, before any action, on `Finish`, when the app goes to the background
  and when the screen is left (`workout-session` scope item 7).

**`muscle_groups`** (`muscle-group-management`, Dexie `version(2)`)
- `id`, `name` (1 to 40 characters, unique by `nameKey`), `createdAt`, `updatedAt`. Other
  features refer to a group by `id`, never by name.
- **Seeded once per database**: eleven default groups are written in the version-change
  transaction, by `populate` for a database created fresh at version 2 and by the `version(2)`
  `upgrade` for one coming from version 1 (one shared function, `seedDefaultMuscleGroups`).
  Dexie runs the table's `creating` hook inside both, so timestamps still come from the hooks.
  Seeded records are ordinary: deleting or renaming one is permanent, nothing re-creates it, and
  an import replaces the store without seeding.

**`meta`** (device-local key-value): last persistence result, undismissed session expiry notice;
not built yet: `lastExportAt`, reminder dismissal. **Not exported, and not overwritten by import.**

**Finishing a workout** is **one Dexie transaction** across `workout_sessions` and
`exercises`: mark the session `finished`; compute the new defaults with the pure
`computeUpdatedDefaults(exercise, entry)` in `/lib/domain`, once per session entry (an
exercise appears at most once in a workout, and so in a session); write them (rest only to repair).

### 4.4 Persistent storage (`navigator.storage.persist()`)
Full decision: ADR 0007. On every start the app calls `navigator.storage.persisted()`, then
`persist()` if needed. If storage is not persisted, Settings shows a non-dismissible warning
and Home a banner. An export reminder (not built yet; proposed: after **14 days**, or **3 days**
if not persisted) appears on Home when finished sessions are newer than the last export.

**[REVISIT: data-export-import]** Thresholds, wording, and whether the reminder can be disabled are
that Brief's. The structural commitment: `meta` holds `lastExportAt` and the persistence state, and
the reminder is a pure `/lib` function of (now, lastExportAt, latest finished session, persisted).

**[REVISIT: pwa-offline-shell]** If Chrome does not grant persistence to the installed PWA on
the developer's device, criterion 5 fails although the warning works as designed: a product
decision for that feature's Checkpoint, not an architecture change.

### 4.5 Export / import format and versioning
Not built yet (`data-export-import`); full decision: ADR 0008. A JSON envelope
(`format: "storva-export"`, `schemaVersion`, `exportedAt`, `appVersion`, `data`) whose
`schemaVersion` is independent of the Dexie version, with forward-only export migrations in
`/lib/backup`. Import is pure `/lib` code up to one transaction that replaces `exercises`,
`workouts`, `workout_sessions` and `muscle_groups` (an empty list stays empty; defaults are never
seeded by an import) after confirmation; any failure leaves the data untouched,
and `meta` is never touched. Timestamps are ISO 8601 strings everywhere (DB and export).

**[REVISIT: data-export-import]** Whether an *in-progress* session is exported (default: yes)
and the exact size limit are that Brief's.

## 5. Browser capabilities (rest timer)
Countdown, beep and wake lock built (rest-timer-*); ADR 0009.
The countdown stores `endsAt` and computes `endsAt - now` in `/lib`; the end beep is a Web Audio
oscillator whose `AudioContext` is created/resumed in the Start press; no Vibration API call
anywhere (criterion 6); the Screen Wake Lock is held while the timer runs and re-acquired on
`visibilitychange`, with a visible notice if unsupported. Both adapters live in `/lib/platform`
behind small interfaces (beep: `restBeeper.ts` via `hooks/useRestBeep.ts`; visible-at-end only;
wake lock: `screenWakeLock.ts` via `hooks/useWakeLock.ts`).

**Resolved (developer, `rest-timer-countdown`, 2026-12-16):** in v1 a running timer does not
survive a reload or tab discard (nothing stored), and it starts only from its Start button, not
when a set is marked done. Either can come back as its own backlog entry.

## 6. Security
- **Input validation:** Zod (`/lib/domain`) validates every form submission and imported file before
  saving (criterion 10, Security Guild); invalid input shows a message, never a silent save.
- **No app secrets** (gitleaks still runs). **Imported strings render only as React text**: no
  `dangerouslySetInnerHTML`.
- **The `connect-src 'self'` CSP** (2.1) mechanically enforces criterion 8.
- **New dependencies:** `dexie`, `@serwist/next` + `serwist`, `zod`, `fake-indexeddb` (dev)
  (justified in 2, 4.1 and 7) and `lucide-react` (justified below). The Testing and Code Style
  Guilds justify their own defaults. Dependabot is enabled (Security Guild). `lucide-react` provides
  tree-shakable icons as React components that render inline `svg` after hydration (no prerendered
  HTML holds one). Client JS carries lucide's small base and, on routes rendering `Icon`, the path
  data of its 18 icons (about 3 kB gzip per route in all, inside the precached JS), with no icon
  font, no image asset, no network request and no hand-drawn SVG paths to maintain.

## 7. Testing, CI and deploy

- **Testing/QA Guild defaults:** Vitest, Testing Library and `user-event`;
  `resolve.tsconfigPaths` (Vite) and an explicit `afterEach(cleanup)`; co-located tests;
  `vitest-axe` assertions in component tests (UX/Frontend). Line coverage on `/lib`: floor 80%,
  committed threshold 99, error and edge cases required; `autoUpdate` rounds down (Ops/Infra).
- **Quest-specific tests:** Dexie upgrade and repository tests against `fake-indexeddb` (a
  true external boundary: jsdom has no IndexedDB, and the data layer is the riskiest code);
  export → import round trips in `/lib/backup` (criterion 4); an `/api/health` route test.
- **End-to-end:** a Testing/QA Guild gap. Criteria 1-7 (airplane mode, install, Wake Lock,
  beep, persistence) depend on a real Android device and are verified **manually on it**, per
  the Brief's own acceptance wording. No Playwright.
- **CI:** `.github/workflows/ci.yml` (the Ops/Infra Guild's steps, in order, commented there)
  and `accessibility.yml` (Lighthouse CI on each Vercel Preview, threshold in
  `lighthouserc.cjs`; home page only, scores in `docs/accessibility.md`). `npm run build` is
  `next build` then `serwist build` (2.1). No `prisma migrate deploy` job (4.2).
- **Size and boundaries:** ESLint limits files to 300 lines and functions to 50 (not in
  tests); older violations are in `eslint-suppressions.json`. `.dependency-cruiser.cjs` forbids
  circular imports, `/lib` importing `/components`, `/app` or `/hooks`, and `/hooks` importing
  `/components` or `/app`; it has no baseline.
- **Pre-push hook** (`.husky/pre-push`): branch name (not on `main`), then the full suite.
- **Pull requests** from 2026-12-03, by the developer's decision: the default in Ops/Infra's
  "Committing directly to `main`" (annex `pipeline-cases.md`). Earlier features were committed
  directly to `main` (notes in `.quest-progress.json`).
- **Deploy:** Vercel, a preview per PR, `main` to production, rollback by promotion, with
  `NEXT_ENABLE_ADAPTER=0` (backlog `service-worker-in-next-build`). A deploy reaches the phone
  after the service-worker update cycle (2.1); a rollback meets the newer-database handling (4.2).

## 8. Monitoring

- **`/api/health`** returns `{ status: "ok" }`, is excluded from the service worker, and is for
  the uptime monitor (developer signup, not set up yet), not the app: criterion 8 is unaffected.
- **`@vercel/analytics` and `@vercel/speed-insights` are not installed** and not rendered: the
  Monitoring Guild's "Metrics" exception (ADR 0002 predates it). Reasons (criterion 8, the
  no-data-exchange non-goal, "all data stays on the device"): ADR 0002. Vercel's dashboard
  metrics for the static deploy and `/api/health` remain.
- **Logging:** client-side errors use `console.error` in the Guild's JSON shape, for remote
  debugging only; never shipped.

## 9. Deviations from Guild defaults

Confirmed by the developer at `/quest-embark`: **D1** IndexedDB via Dexie instead of Vercel Postgres
and Prisma, **D2** camelCase record fields, **D3** timestamps from Dexie hooks (all ADR 0001),
**D4** no Vercel Analytics or Speed Insights (ADR 0002). Under Guilds 0.1.40 none is still a
deviation: D1-D3 match the Data annex `client-side-persistence.md`, and D4 is the Monitoring Guild's
"Metrics" exception. They are not the D1-D3 of `workout-session`'s "Known limitations". Deviations
deferred to later work are in `docs/feature-backlog.md`, "tooling" ones in `docs/conformance.md`.

**Additions no Guild covers:** `/lib/backup` (not built yet) and the `connect-src 'self'` CSP.

## 10. Decisions that may need revisiting (extensibility risks)

- **Static routes + precached RSC payloads (2.1)**: a Next.js or Serwist upgrade. Works today
  (ADR 0003) but depends on Next.js's RSC request conventions. Fallback: single-route shell.
- **Measurement as a two-variant union (4.3)**: **exercise-management**. Mixed measurements or
  reps-only fit as a new variant; a *combined* kind also needs a migration (ADR 0010).
- **Timer state not persisted across reload (5)**: kept in v1; an additive optional field later.
- **In-progress session exported; reminder 14/3 days (4.4, 4.5)**: **data-export-import**, product.
- **History as embedded sets with an `exerciseIds` index (4.3)**: held for **workout-history**;
  heavy analytics (out-of-v1 charts) might want a per-set store derived from it, shape unchanged.
- **No Vercel Analytics (D4)**: any later need for usage metrics. Would need an offline-safe,
  same-origin-only design first.
- **Flat `components/`, `lib/domain/`, `lib/db/` (3)**: each feature grows codemap "Features".

Resolved: update UX and Serwist build (`pwa-offline-shell`); set count per workout item and one
occurrence of an exercise per workout (`workout-management`); deleting a referenced exercise is
blocked (`exercise-management`, `workout-management`); default write-back, and one session in
progress with resume, discard and expiry (`workout-session`). A `/quest-forge` that hits a tension
above uses the Checkpoint, like any architecture deviation; it never works around this silently.
