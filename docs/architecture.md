# Architecture — storva

Written by Loremaster (Architect) during `/quest-embark`, after Herald's
Checkpoint approved `docs/quest-brief.md`. The output location follows the
AI/Agents Guild, "Standard agent output locations" (Loremaster row).

This design came before any Feature Brief existed. Stale parts were updated on
2026-12-03 (`/quest-adopt` upgrade to Guilds 0.1.33): Guild statuses, and what
ADRs 0003 to 0005 settled. The modules as built are in `docs/codemap.md`.
Following the Architecture Guild's "Extensibility over premature optimization at `/quest-embark`", every
decision that may need another look once a backlog entry is forged is
marked **[REVISIT: <backlog entry>]** and listed again in section 10.

Choices that deviated from Guild defaults when they were made are listed in
section 9, with their status today.

---

## 1. Shape of the system

storva is a static, client-only, offline-first Progressive Web App:

- **Vercel serves the app shell and nothing else.** HTML, JS, CSS, icons,
  the web app manifest and the service worker come from Vercel. Vercel
  stores no user data and the app sends no user data anywhere.
- **All data lives on the device** in the browser's IndexedDB, under the
  app's own origin.
- **The service worker** precaches the whole app shell. After the first
  online visit, every route works in airplane mode.
- **The only server-side code** is the Monitoring Guild's `/api/health`
  route. An external uptime monitor polls it. The app itself never calls
  it, and the service worker never caches it.

There is no backend, no database server, no authentication and no
third-party network traffic (Quest Brief, Scope / Out of scope; acceptance
criteria 8 and 9).

## 2. Stack

| Concern | Choice | Guild status |
|---|---|---|
| Framework | Next.js (App Router) + TypeScript, `strict: true` | Architecture Guild default, followed |
| Deploy | Vercel, committed `vercel.json` with `{"framework": "nextjs"}` | Ops/Infra Guild default, followed |
| Offline / installability | Service worker built with **Serwist** (`@serwist/next` + `serwist`); web app manifest via Next's `app/manifest.ts` | Architecture Guild, annex `offline-pwa.md`, followed (see 2.1) |
| Local persistence | **IndexedDB via Dexie** | Data Guild, annex `client-side-persistence.md` (see section 4; open points in `docs/conformance.md`) |
| Validation | Zod, for form input, import files, and as the source of persisted record types | Security Guild default, followed |
| State management | No library. React state plus Dexie live queries; session drafts live outside React state (ADR 0005) | Architecture Guild leaves this open; no library is needed |
| Tests | Vitest + Testing Library + `vitest-axe`; `fake-indexeddb` (dev only) for `/lib/db` tests | Testing/QA Guild default, plus one dev dependency (see section 7) |
| Lint / format | `eslint-config-next` + `eslint-config-prettier`, Guild Prettier config, `dependency-cruiser` (see section 7) | Code Style Guild default, followed |
| Analytics / Speed Insights | **Not installed** | Monitoring Guild, "Metrics" exception (see section 8) |

**Why the default stack still fits.** Nothing in the Brief rules out
Next.js. It needs installability, offline use and an HTTPS host, and
Next.js on Vercel gives all three. A non-Next stack (for example Vite +
React as a pure SPA) would arguably fit a no-backend PWA slightly better.
But the Brief gives no technical reason that *forces* a change, so the
Guild default stands: **no stack deviation**.

### 2.1 How Next.js is used in an offline, client-only app

These are structural rules inside the default stack. They came from the
offline requirement; rules 1 and 3 are now also Guild rules (annex
`offline-pwa.md`).

1. **Every route is static.** No dynamic route segments (`[id]`) for user
   data, because the IDs are created on the device and the server never
   knows them. Detail and edit screens are static routes that read the
   record ID from the query string (for example `/exercises/edit?id=…`).
   `useSearchParams` sits behind a `<Suspense>` boundary so every page can
   still be prerendered at build time.
2. **Server Components render the shell. Client Components handle the
   data.** The root layout, page frames and static headings stay Server
   Components, rendered at build time, as the Architecture Guild's
   "Client vs Server Components" rule requires. Anything that reads or
   writes IndexedDB, or uses Wake Lock or Web Audio, is a browser-only
   API and is marked `"use client"`. In this app that covers most
   interactive views. That is expected here, not "use client just in
   case".
3. **Service worker.** Serwist precaches the build output plus every
   route's prerendered HTML and RSC payload. Client-side navigation and
   normal reloads both work offline (a force reload bypasses the service
   worker by design). `/api/*` is excluded from all caching.
   - **Update strategy:** a new service worker installs in the background
     when the phone is online. It does **not** call `skipWaiting()`
     automatically. The app shows an "Update ready, reload" prompt, and
     never shows it while a workout session is in progress. A reload
     must never interrupt a running workout.
   - `sw.js` must be served with `Cache-Control: no-cache` (via
     `next.config` headers) so update checks are not served stale.
4. **Network guard for criterion 8.** A response header
   `Content-Security-Policy: connect-src 'self'` (set in `next.config`
   headers) makes the browser block any fetch, XHR or beacon to another
   origin. `next.config.ts` also sets other restrictive directives and
   security headers. `script-src` stays open, because a strict one
   would need per-request nonces, which forces dynamic rendering and
   breaks offline prerendering. The Security Guild lists CSP as out of
   scope, so this is a Quest-specific judgment call, not a Guild rule.

**Settled by `pwa-offline-shell`.** RSC payloads are precached by the
service worker itself (ADR 0003), and Serwist runs in configurator mode
(`serwist build` after `next build`), so the default Turbopack build works.
If a Next.js upgrade breaks offline navigation, the fallback is to collapse
the app into a **single static route** (`/`) with client-side view
switching. Only `/app` would change. `/lib`, `/components` and the data
model would not. The offline check (annex `offline-pwa.md`) runs again
after any Next.js or Serwist upgrade.

## 3. Folder structure

The Architecture Guild default (`/app`, `/components`, `/lib`, `/hooks`,
`/testing`, co-located tests) plus the UX/Frontend Guild's
`/styles/tokens.ts`. Entries marked "not built yet" belong to planned
features.

```
/app                      Routes (App Router). All static.
  layout.tsx              Root layout (Server Component)
  page.tsx                Home: start or resume a workout, storage warning
                          (recent sessions, backup reminder: not built yet)
  not-found.tsx           Unknown paths
  manifest.ts             Web app manifest (standalone display, icons, theme colors from tokens)
  sw.ts                   Service worker source (Serwist)
  exercises/              list, new/, edit/?id=
  workouts/               list, new/, edit/?id=
  session/                the active workout session (sets, done marks; rest timer not built yet)
  history/                list, entry/?id= (not built yet)
  settings/               storage status (export, import: not built yet)
  api/health/route.ts     Monitoring Guild healthcheck (never cached by the SW)
/components               Reusable UI components (one per file, PascalCase)
/hooks                    React hooks bridging /lib to the UI
/lib                      Pure logic + data access. No React imports.
  domain/                 Zod schemas, inferred types, pure rules (e.g. default write-back)
  db/                     Dexie database, version history (migrations), repositories
  backup/                 Export envelope, import parsing/validation, export-format migrations (not built yet)
  platform/               Thin adapters over browser APIs (storage persistence, service
                          worker, log; wake lock and beep not built yet)
/styles                   tokens.ts (UX/Frontend Guild design tokens), controls.ts (shared styles)
/testing                  Fixtures and fakes shared by test suites
/public                   Icons (incl. maskable), static assets
/docs                     quest-brief, feature-backlog, architecture, features/, accessibility.md, adr/
```

Structural notes:

- **`/hooks`.** Hooks such as `useLiveQuery` wrappers,
  `useRestTimer` and `useWakeLock` import React, so the Architecture Guild
  forbids them in `/lib`. They are not components either, and the Code
  Style Guild's one-component-per-file rule makes `/components` a poor
  fit. Hooks stay thin: they call `/lib` and hold no business rules, as
  the Guild's "Folder structure" now says.
- **`/lib/db` and `/lib/platform` are data-access/adapter code inside
  `/lib`.** The Architecture Guild allows this ("Folder structure"). Both are tested at the true external
  boundary: `fake-indexeddb` stands in for IndexedDB, and stubbed
  `navigator.wakeLock`, `AudioContext` and `navigator.storage` stand in
  for the browser APIs. They count toward the `/lib` coverage
  threshold (section 7).
- **`/lib` is larger than usual.** Almost all behaviour (default
  write-back, set editing, validation, import/export, migrations, timer
  arithmetic) is pure logic. `/app` and `/components` should be wiring
  and rendering only. Every `/lib` function that depends on time takes
  `now` as a parameter (Testing/QA Guild, "Deterministic").
- **No `mocks/` and no `docs/integration-contract.md`.** Herald's intake
  flagged no external dependency, and the Brief excludes all external
  services.

## 4. Persistence

### 4.1 Decision

storva **does need persistence**: exercises, workouts, defaults and
history must survive restarts (criterion 3). The Data Guild applies
because the Brief declares a persistent-storage need. Its server-side
defaults do not fit, for reasons the Brief itself states, so its annex
`client-side-persistence.md` applies (the annex did not exist when this was
decided; see ADR 0001).

**IndexedDB on the device, accessed through Dexie, instead of Vercel
Postgres + Prisma.** Stated reasons from the Brief:

- "No cloud sync or server-side storage. There is no backend."
- "All data stays on the device."
- Every capability must work fully offline, including after a restart in
  airplane mode (criteria 2 and 3).
- The app must make no network request except to its own origin, and none
  while offline (criterion 8).

A server database cannot satisfy any of these.

**Why IndexedDB + Dexie over the alternatives:**

- **localStorage** is rejected. It is synchronous, capped at a few MB, has
  no transactions and no schema versioning.
- **Raw IndexedDB or `idb`** is rejected. It would mean hand-rolling
  version upgrades and transactions.
- **SQLite-WASM / OPFS** is rejected. The heavy WASM payload is overkill
  for personal-scale data.
- **Dexie** (one-sentence justification per the Security Guild): it gives
  declared, versioned schema upgrades (`db.version(n).stores(...).upgrade(...)`),
  atomic multi-store transactions and live queries over IndexedDB with
  little code, which covers the Brief's migration and atomic-import needs
  directly. `hooks/useLiveQuery.ts` wraps Dexie's own `liveQuery`;
  `dexie-react-hooks` is not used.

### 4.2 How each Data Guild rule maps

"Deviation" below is against the server-side core rules; the annex
`client-side-persistence.md` now defines these on-device equivalents.

| Data Guild rule | Treatment here |
|---|---|
| Default database (Vercel Postgres) | **Deviation**: IndexedDB (above) |
| ORM and migrations (Prisma, committed migrations, forward-only) | **Deviation in tool, spirit kept**: Dexie's version history in `/lib/db` *is* the committed migration history. Versions are append-only and forward-only, and an existing `version(n)` block is never edited after it ships. Each upgrade has a test that seeds data at version *n*, opens at *n+1* and checks the result. |
| Expand/contract (rollback safety) | **Analogue kept**: a Vercel rollback can serve older code to a device whose DB is already at a newer version. Dexie 4 does not surface `VersionError`, so the app compares versions itself before and after opening (ADR 0004) and must show a clear blocking message ("your data was written by a newer version of storva, reconnect to update"). It must never crash, write to the DB or try to downgrade. Schema changes prefer additive changes (new optional fields, new stores) so older code keeps working where possible. |
| Modeling: plural `snake_case` table names | **Followed**: object stores are `exercises`, `workouts`, `workout_sessions`, `meta`. |
| Modeling: `snake_case` column names | **Deviation** (the annex's rule today): record fields are **camelCase**. The Guild's split relies on Prisma's `@map` layer. Here, stored objects *are* the TypeScript objects, so snake_case would either leak into all TS code (against the Code Style Guild's camelCase rule) or need a hand-written mapper per entity with no type-safety benefit. |
| Modeling: UUID `id` | **Followed**: `crypto.randomUUID()` (available in secure contexts; the app is HTTPS-only). |
| Modeling: `created_at`/`updated_at` set by the DB | **Partially followed**: every record has `createdAt`/`updatedAt` (ISO 8601 strings). IndexedDB has no defaults or triggers, so they are set centrally by Dexie `creating`/`updating` hooks in `/lib/db`, never at call sites. That is the closest available equivalent. |
| Backup and retention (provider PITR) | **Replaced**: there is no provider. JSON export/import (section 4.5) plus `navigator.storage.persist()` (section 4.4) are the backup strategy, as the Brief defines. |
| Migrations in CI/CD (`prisma migrate deploy`) | **Not applicable**: migrations run on the device when the DB opens. The CI analogue is the upgrade tests above, which run in the normal unit-test job. |
| Dependency-aware healthcheck | **Not applicable**: the server has no database to check. `/api/health` stays the plain Monitoring Guild route. |
| Connection string as a secret | **Not applicable**: no connection string. The Quest has no secrets at all; `.env.example` exists but is empty, per the Ops/Infra Guild. |

### 4.3 Data model (structural level)

Fields named here are structural commitments. Exact validation ranges,
optional fields and UI semantics belong to each feature's Feature Brief.
Every persisted shape is defined once as a Zod schema in `/lib/domain`.
TypeScript types are inferred from those schemas, and the same schemas
validate form input and imported files. That makes them the single source
of truth for what a valid record is.

**`exercises`**

- `id`, `name`, `createdAt`, `updatedAt`
- `measurement`: a **discriminated union on `kind`**:
  - `{ kind: "load", defaultLoadKg, defaultReps }`
  - `{ kind: "duration", defaultDurationSec }`
- `defaultRestSec`
- Units are encoded in field names (`Kg`, `Sec`), and durations are
  integer seconds.
- *Extensibility:* the union leaves room for a third measurement kind
  (for example bodyweight reps-only, or distance) as a new variant
  rather than a redesign. Only `"load"` and `"duration"` exist in v1.

**`workouts`**

- `id`, `name`, `createdAt`, `updatedAt`
- `items`: an **ordered array embedded in the workout record**. Each item
  is `{ id, exerciseId, plannedSets }` (`plannedSets` added by
  `workout-management`).
- Items have their own `id`, so per-item data can be added later without
  restructuring. Examples: a note, or allowing the same exercise twice.
- Embedding keeps a workout edit atomic and keeps the export shape
  simple. Workouts are small, so a separate join store would add nothing.

**`workout_sessions`** (history plus the in-progress session)

- `id`, `status: "in-progress" | "finished"`, `startedAt`, `finishedAt?`,
  `createdAt`, `updatedAt`
- `workoutId` is a reference that **may dangle**. History must outlive
  the deletion of its workout.
- `workoutName` is a **snapshot** taken when the session starts.
- `exercises`: an ordered array. Each entry is
  `{ exerciseId, exerciseName (snapshot), measurementKind (snapshot), restSec, plannedSets (snapshot), done, sets[] }`.
- Each set is a discriminated union matching the exercise kind, with its
  own UUID, so an edit still lands on the right set after another window
  added or removed sets:
  - `{ id, kind: "load", loadKg, reps, done }`
  - `{ id, kind: "duration", durationSec, done }`
- Index: `exerciseIds` (multiEntry) and `startedAt`. Cheap now, and they
  let per-exercise history queries ("last time I did bench press", or
  charts later) avoid scanning every session.
- **Snapshots are deliberate.** History shows "what was actually done"
  (Brief, Review) even if the exercise or workout is later renamed,
  edited or deleted.
- **The in-progress session is persisted as it is edited**, not held only
  in memory. Android Chrome can discard a backgrounded tab mid-workout,
  and losing a half-finished session would break the core loop. Actions
  (done marks, adding and removing sets) are written at once. A typed
  value is written when its field loses focus, before any action, on
  `Finish`, when the app goes to the background and when the screen is
  left, not on each keystroke (`workout-session` scope item 7).

**`meta`** (key-value, device-local)

- Holds device state such as `lastExportAt`, reminder dismissal and the
  last known persistence result.
- **Not exported, and not overwritten by import.** It describes this
  device, not the user's training data.

**Finishing a workout.** These steps run as **one Dexie transaction**
across `workout_sessions` and `exercises`, so a crash can never leave
history and defaults out of sync:

1. Mark the session `finished`.
2. Compute the new defaults with a pure function
   `computeUpdatedDefaults(exercise, entry)` in `/lib/domain`, once per
   session entry. An exercise appears at most once in a workout, and so in
   a session.
3. Write the new defaults to the exercises.

### 4.4 Persistent storage (`navigator.storage.persist()`)

Decided here, as the Brief's Open question 2 asks:

- **On every app start**, call `navigator.storage.persisted()`. If it
  returns `false`, call `navigator.storage.persist()`. Chrome grants or
  denies silently, based on heuristics such as installation and
  engagement, and there is no prompt. Asking on every start is free and
  picks up a later grant.
- **If storage is not persisted** (denied, or the API is missing):
  - Show a **persistent, non-dismissible warning** on the Settings screen
    and a compact banner on Home: "Storage is not persistent — the
    browser may clear your data. Export a backup regularly."
  - Apply the export reminder below at its stricter threshold.
- **Export reminder (applies in both cases).** It appears on Home when
  there are finished sessions newer than `lastExportAt` (or there has
  never been an export) and the last export is older than a threshold.
  - Proposed thresholds: **14 days** when storage is persisted, **3
    days** when it is not.
  - The reminder is dismissible. Dismissing it snoozes it; it does not
    disable it.
  - It links straight to Export.

**[REVISIT: data-export-import]** The exact thresholds, the wording, and
whether the reminder can be disabled entirely are product details for
that feature's Brief. The structural commitment is only this: `meta`
holds `lastExportAt` and the persistence state, and the reminder logic is
a pure `/lib` function of (now, lastExportAt, latest finished session,
persisted).

**[REVISIT: pwa-offline-shell]** Criterion 5 assumes Chrome grants
persistence to the installed PWA. If it does not on the developer's
device, the warning above is the designed behaviour, but criterion 5
itself would fail. That is a product decision to raise at that feature's
Checkpoint, not an architecture change.

### 4.5 Export / import format and versioning

- **Envelope:**
  `{ format: "storva-export", schemaVersion: <int>, exportedAt, appVersion, data: { exercises, workouts, workoutSessions } }`.
  - `format` lets the app reject an unrelated JSON file early.
  - `schemaVersion` starts at `1`.
- **Two separate version numbers.** The export `schemaVersion` is
  **independent of** the Dexie DB version. Index-only DB changes do not
  touch the export format.
  - Each export-format bump adds one pure migration step
    `vN → vN+1` in `/lib/backup`.
  - Import migrates older files forward to the current version, then
    validates.
  - A file with a **newer** `schemaVersion` than the app understands is
    rejected with a visible message ("this backup was made by a newer
    version of storva").
- **Import pipeline**, all pure `/lib` code except the final write:
  1. Check the size limit.
  2. `JSON.parse`, then validate the envelope.
  3. Migrate forward.
  4. Validate the full data with the domain Zod schemas, plus
     referential checks (session and workout item IDs are well-formed;
     dangling `exerciseId`s are allowed, as they are in the live DB).
  5. Ask for explicit user confirmation ("replace all data").
  6. In **one transaction**, clear `exercises`, `workouts` and
     `workout_sessions` and bulk-insert the imported records.
  - Any failure before step 6 leaves existing data untouched. A failure
    inside step 6 rolls the transaction back.
  - `meta` is not touched, except that `lastExportAt` is left as it was.
- **Export:** read all three stores in one read transaction, then
  serialize. The file is delivered as a Blob download named
  `storva-backup-YYYY-MM-DD.json`.
- **Timestamps** are ISO 8601 strings everywhere (DB and export). They
  are readable in the JSON and sort correctly as index keys.

**[REVISIT: data-export-import]** Whether an *in-progress* session is
included in the export (current default: yes, since it is a record in
`workout_sessions`) and the exact size limit are details for that
feature's Brief.

## 5. Browser capabilities (rest timer)

Structural decisions only. Behaviour belongs to the `rest-timer` Feature
Brief.

- **Timestamp-based countdown.** The timer stores `endsAt`; it does not
  count ticks. Remaining time is the pure function `endsAt - now` in
  `/lib`, so a throttled or paused render loop cannot drift.
- **Beep via the Web Audio API.** An oscillator is generated in code, so
  there is no audio file and no network. The `AudioContext` is
  created/resumed inside the user gesture that starts the timer, which
  Chrome's autoplay policy requires. There is no Vibration API call
  anywhere (criterion 6).
- **Screen Wake Lock.** Request `navigator.wakeLock.request("screen")`
  when the timer starts and release it on finish or cancel. Android
  releases the lock automatically when the page is hidden, so it is
  re-acquired on `visibilitychange` if the timer is still running. If the
  API is unsupported, show a visible notice instead of failing silently.
- Both adapters live in `/lib/platform`, behind small interfaces, so the
  timer logic can be tested with fakes.

**[REVISIT: rest-timer]** Two open questions:

- Whether a running timer should survive an app reload or tab discard.
  Persisting `endsAt` on the in-progress session would allow it, and the
  model leaves room for that as an optional field.
- Whether the timer starts automatically when a set is marked done.

Both are product decisions.

## 6. Security

- **Input validation:** Zod schemas from `/lib/domain` validate every form
  submission and every imported file before anything is saved (criterion
  10, Security Guild). Invalid input produces a visible message, never a
  silent save.
- **No secrets.** gitleaks still runs, per the Guild.
- **Imported strings are rendered only as React text.** No
  `dangerouslySetInnerHTML` anywhere.
- **The `connect-src 'self'` CSP** (section 2.1) mechanically enforces
  criterion 8.
- **New dependencies**, each with its one-sentence justification in
  sections 2 and 4.1: `dexie`, `@serwist/next` + `serwist`, `zod`, and
  `fake-indexeddb` (dev). Testing
  and Code Style Guild defaults are already justified by those Guilds.
  Dependabot is enabled per the Security Guild.

## 7. Testing, CI and deploy

- **Testing/QA Guild defaults apply:**
  - Vitest, Testing Library and `user-event`.
  - `resolve.tsconfigPaths` (Vite) and an explicit `afterEach(cleanup)`.
  - Co-located tests.
  - Line coverage on `/lib`: the Guild's floor is 80%, the committed
    threshold is 99, with error and edge cases required. `autoUpdate` is a
    function that rounds down to whole points, a developer-approved
    difference from the Ops/Infra Guild's `autoUpdate: true`.
  - `vitest-axe` assertions in component tests (UX/Frontend Guild).
- **Tests specific to this Quest, all within the Guild's layer rules:**
  - Dexie upgrade tests and repository tests against `fake-indexeddb`.
    `fake-indexeddb` is mocking a true external boundary, as the Guild
    allows. One-sentence justification: jsdom has no IndexedDB, and the
    data layer is the riskiest code in the app.
  - Export → import round-trip tests in `/lib/backup` (the unit-level
    mirror of criterion 4).
  - An `/api/health` route test (Monitoring Guild).
- **End-to-end:** the Testing/QA Guild lists e2e as an open gap. The
  airplane-mode, install, Wake Lock, beep and persistence criteria (1-7)
  depend on a real Android device and are verified **manually on the
  device**, per the Brief's own acceptance wording. No Playwright is
  added.
- **CI:** `.github/workflows/ci.yml` runs on pull requests and on pushes to
  `main`, in the Ops/Infra Guild's order:
  - On pull requests not authored by Dependabot: branch name, then commit
    messages.
  - In parallel: ESLint, `lint:deps`, markdown size (`guildhall check`),
    format check, `tsc --noEmit`, `vitest --coverage`,
    `npm audit --audit-level=high`, gitleaks.
  - Build, only after all of those pass.
  - `accessibility.yml` runs Lighthouse CI (Accessibility ≥ 90) when a
    Vercel Preview deployment succeeds. No Preview was audited yet.
  - The Build step is `next build` then `serwist build` (section 2.1).
  - There is no `prisma migrate deploy` job.
- **Size and boundaries:** ESLint limits files to 300 lines and functions to
  50 (not in tests). Violations that predate the rule are in
  `eslint-suppressions.json`. `.dependency-cruiser.cjs` forbids circular
  imports, `/lib` importing `/components`, `/app` or `/hooks`, and `/hooks`
  importing `/components` or `/app`; it has no baseline.
- **Pre-push hook** (`.husky/pre-push`): the branch name, except on `main`,
  then the full suite.
- **Pull requests:** earlier features were committed directly to `main`
  (notes in `.quest-progress.json`). From 2026-12-03 changes go through pull
  requests, by the developer's decision: the default of the Ops/Infra Guild's
  "Committing directly to `main`" (annex `pipeline-cases.md`).
- **Deploy:** Vercel, preview per PR, `main` goes to production, and
  rollback by promotion, all per the Ops/Infra Guild. Two notes:
  - Production deploys reach the phone only after the service-worker
    update cycle (section 2.1).
  - A rollback is subject to the newer-database handling in
    section 4.2 (ADR 0004).

## 8. Monitoring

- **`/api/health` is kept** (Monitoring Guild), returning
  `{ status: "ok" }`. It is excluded from the service worker. The uptime
  monitor (a one-time developer signup) polls it. That traffic comes from
  the monitor, not from the app, so criterion 8 is unaffected.
- **`@vercel/analytics` and `@vercel/speed-insights` are not
  installed**, and `<Analytics />` / `<SpeedInsights />` are not rendered.
  This uses the Monitoring Guild's "Metrics" exception (ADR 0002 predates
  it). Stated reasons from the Brief:
  - Criterion 8: "makes none [network requests] at all while offline".
    Both components send beacons at runtime, including attempts while
    offline.
  - The Brief's non-goal of data exchange with other services.
  - The beacons go to Vercel's same-origin `/_vercel/*` paths, but they
    still send usage telemetry off the device, which the "all data stays
    on the device" framing excludes.

  Vercel's dashboard metrics for the static deploy and `/api/health`
  remain available.
- **Logging:** client-side errors use `console.error` with the Guild's
  JSON shape, for remote-debugging sessions only. Nothing is shipped
  anywhere.

## 9. Deviations from Guild defaults

Confirmed by the developer at `/quest-embark` (D1-D3: ADR 0001; D4: ADR
0002). Under Guilds 0.1.33 none is still a deviation: D1-D3 match the Data
Guild's annex `client-side-persistence.md`, and D4 is the Monitoring Guild's
"Metrics" exception. D1-D4 here are not the D1-D3 of `workout-session`'s
"Known limitations". Open deviations are in `docs/conformance.md`.

| # | Guild | Default | This Quest | Stated reason |
|---|---|---|---|---|
| D1 | Data | Vercel Postgres + Prisma (and its CI migration job, PITR backup, DB healthcheck, `DATABASE_URL`) | IndexedDB via Dexie on the device. Forward-only, versioned upgrades in `/lib/db`. Backup = JSON export + `persist()` | Brief: no backend, all data on device, fully offline, no network beyond own origin |
| D2 | Data, Modeling conventions | `snake_case` column names | camelCase record fields (store names remain plural `snake_case`) | No ORM mapping layer. snake_case would leak into all TS code or need hand-written mappers |
| D3 | Data, Modeling conventions | `created_at`/`updated_at` maintained by the database | `createdAt`/`updatedAt` set centrally by Dexie hooks in `/lib/db` | IndexedDB has no defaults or triggers. Hooks are the closest equivalent |
| D4 | Monitoring, Metrics | Install and render Vercel Analytics + Speed Insights at scaffold | Not installed | Criterion 8 (no requests while offline) and the no-data-exchange non-goal |

Not deviations, but **additions** no Guild covers: the `/lib/backup`
sub-structure (not built yet) and the `connect-src 'self'` CSP header.

**ADRs** are in `/docs/adr/`.

## 10. Decisions that may need revisiting (extensibility risks)

| Decision | Could be forced to change by | Why it is uncertain |
|---|---|---|
| Static routes + precached RSC payloads (section 2.1) | A Next.js or Serwist upgrade | Works today (ADR 0003), but depends on Next.js's RSC request conventions. Fallback: single-route shell (only `/app` changes) |
| Measurement as a two-variant discriminated union (section 4.3) | **exercise-management** | A forged Brief may want mixed measurements (for example weighted carries: load + duration) or reps-only. The union is extensible, but a *combined* kind would need a new variant plus a migration |
| Timer state not persisted across reload (section 5) | **rest-timer** | Persisting `endsAt` is an additive optional field if wanted |
| Export includes the in-progress session; reminder thresholds 14/3 days (sections 4.4, 4.5) | **data-export-import** | Product details |
| History stored as embedded sets inside sessions, with an `exerciseIds` index (section 4.3) | **workout-history** (and the out-of-v1 charts) | Embedded sets are right for display and atomic writes. Heavy cross-session analytics might later want a derived per-set store, which can be built from existing data without changing the source shape |
| No Vercel Analytics (D4) | Any later need for usage metrics | Would need an offline-safe, same-origin-only design first |

Resolved and removed from this table: the update UX and Serwist's build
integration (`pwa-offline-shell`);
the set count per workout item, and one occurrence of an exercise per workout
(`workout-management`); deleting a referenced exercise, which is blocked
(`exercise-management`, `workout-management`); the default write-back rule,
and one session in progress with resume, discard and expiry
(`workout-session`).

When a `/quest-forge` invocation hits one of these tensions, it routes the
change back through the same Checkpoint channel as any other architecture
deviation, rather than working around this document silently.
