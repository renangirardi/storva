# Architecture — storva

Written by Loremaster (Architect) during `/quest-embark`, after Herald's
Checkpoint approved `docs/quest-brief.md`. The output location follows the
AI/Agents Guild, "Standard agent output locations" (Loremaster row).

This design comes before any Feature Brief exists. Only the loose entries
in `docs/feature-backlog.md` are known. Following the Architecture Guild's
"Extensibility over premature optimization at `/quest-embark`", every
decision that may need another look once a backlog entry is forged is
marked **[REVISIT: <backlog entry>]** and listed again in section 10.

Deviations from Guild defaults are marked **[DEVIATION — for the
Checkpoint]** and listed again in section 9.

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
| Offline / installability | Service worker built with **Serwist** (`@serwist/next` + `serwist`); web app manifest via Next's `app/manifest.ts` | Not covered by any Guild (see 2.1) |
| Local persistence | **IndexedDB via Dexie** | **[DEVIATION — for the Checkpoint]** from the Data Guild (see section 4) |
| Validation | Zod, for form input, import files, and as the source of persisted record types | Security Guild default, followed |
| State management | No library. React state plus Dexie live queries | Architecture Guild leaves this open; no library is needed |
| Tests | Vitest + Testing Library + `vitest-axe`; `fake-indexeddb` (dev only) for `/lib/db` tests | Testing/QA Guild default, plus one dev dependency (see section 7) |
| Lint / format | `eslint-config-next` + `eslint-config-prettier`, Guild Prettier config | Code Style Guild default, followed |
| Analytics / Speed Insights | **Not installed** | **[DEVIATION — for the Checkpoint]** from the Monitoring Guild (see section 8) |

**Why the default stack still fits.** Nothing in the Brief rules out
Next.js. It needs installability, offline use and an HTTPS host, and
Next.js on Vercel gives all three. A non-Next stack (for example Vite +
React as a pure SPA) would arguably fit a no-backend PWA slightly better.
But the Brief gives no technical reason that *forces* a change, so the
Guild default stands: **no stack deviation**.

### 2.1 How Next.js is used in an offline, client-only app

These are structural rules inside the default stack. They follow from the
offline requirement, not from Guild text.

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
   hard reloads both work offline. `/api/*` is excluded from all caching.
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
   origin. It limits `connect-src` only, because a strict `script-src`
   would need per-request nonces, which forces dynamic rendering and
   breaks offline prerendering. The Security Guild lists CSP as out of
   scope, so this is a Quest-specific judgment call, not a Guild rule.

**[REVISIT: pwa-offline-shell]** Precaching App Router RSC payloads for
offline client navigation is the riskiest technical assumption in this
design. Acceptance criterion 2 (full airplane-mode pass) is the test. If
static routes cannot be made reliable offline, the fallback is to
collapse the app into a **single static route** (`/`) with client-side
view switching. Only `/app` would change. `/lib`, `/components` and the
data model would not. Serwist's integration with the Next.js major
version installed at scaffold time (webpack vs Turbopack build) must also
be checked during scaffold. If only the webpack integration works, use
`next build --webpack`.

## 3. Folder structure

The Architecture Guild default (`/app`, `/components`, `/lib`, co-located
tests) plus the UX/Frontend Guild's `/styles/tokens.ts`, with two
additions marked below.

```
/app                      Routes (App Router). All static.
  layout.tsx              Root layout (Server Component)
  page.tsx                Home: start a workout, recent sessions, storage/backup warnings
  manifest.ts             Web app manifest (standalone display, icons, theme colors from tokens)
  sw.ts                   Service worker source (Serwist)
  exercises/              list, new/, edit/?id=
  workouts/               list, new/, edit/?id=
  session/                the active workout session (sets, done marks, rest timer)
  history/                list, entry/?id=
  settings/               storage status, export, import
  api/health/route.ts     Monitoring Guild healthcheck (never cached by the SW)
/components               Reusable UI components (one per file, PascalCase)
/hooks                    ADDITION: React hooks bridging /lib to the UI
/lib                      Pure logic + data access. No React imports.
  domain/                 Zod schemas, inferred types, pure rules (e.g. default write-back)
  db/                     Dexie database, version history (migrations), repositories
  backup/                 Export envelope, import parsing/validation, export-format migrations
  platform/               ADDITION (inside /lib): thin adapters over browser APIs
                          (storage persistence, wake lock, beep)
/styles/tokens.ts         UX/Frontend Guild design tokens (default values)
/public                   Icons (incl. maskable), static assets
/docs                     quest-brief, feature-backlog, architecture, features/, accessibility.md, adr/
```

Structural notes:

- **`/hooks` (addition).** Hooks such as `useLiveQuery` wrappers,
  `useRestTimer` and `useWakeLock` import React, so the Architecture Guild
  forbids them in `/lib`. They are not components either, and the Code
  Style Guild's one-component-per-file rule makes `/components` a poor
  fit. Hooks stay thin: they call `/lib` and hold no business rules. This
  is an extension of the Guild layout, not a deviation from it, because
  nothing in the Guild forbids a top-level directory.
- **`/lib/db` and `/lib/platform` are data-access/adapter code inside
  `/lib`.** The Architecture Guild already allows this ("a thin
  data-access wrapper in `/lib`"). Both are tested at the true external
  boundary: `fake-indexeddb` stands in for IndexedDB, and stubbed
  `navigator.wakeLock`, `AudioContext` and `navigator.storage` stand in
  for the browser APIs. They count toward the 80% `/lib` coverage
  threshold.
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
because the Brief declares a persistent-storage need. But its defaults do
not fit, for reasons the Brief itself states.

**[DEVIATION — for the Checkpoint] IndexedDB on the device, accessed
through Dexie, instead of Vercel Postgres + Prisma.** Stated reasons from
the Brief:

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
  directly. `dexie-react-hooks` (`useLiveQuery`) may be added under the
  same justification, or replaced by a small hook over Dexie's own
  `liveQuery`; Artificer picks one at scaffold time.

### 4.2 How each Data Guild rule maps

| Data Guild rule | Treatment here |
|---|---|
| Default database (Vercel Postgres) | **Deviation**: IndexedDB (above) |
| ORM and migrations (Prisma, committed migrations, forward-only) | **Deviation in tool, spirit kept**: Dexie's version history in `/lib/db` *is* the committed migration history. Versions are append-only and forward-only, and an existing `version(n)` block is never edited after it ships. Each upgrade has a test that seeds data at version *n*, opens at *n+1* and checks the result. |
| Expand/contract (rollback safety) | **Analogue kept**: a Vercel rollback can serve older code to a device whose DB is already at a newer version, and Dexie then throws `VersionError`. The app must catch this and show a clear blocking message ("your data was written by a newer version of storva, reconnect to update"). It must never crash, write to the DB or try to downgrade. Schema changes prefer additive changes (new optional fields, new stores) so older code keeps working where possible. |
| Modeling: plural `snake_case` table names | **Followed**: object stores are `exercises`, `workouts`, `workout_sessions`, `meta`. |
| Modeling: `snake_case` column names | **[DEVIATION — for the Checkpoint]**: record fields are **camelCase**. The Guild's split relies on Prisma's `@map` layer. Here, stored objects *are* the TypeScript objects, so snake_case would either leak into all TS code (against the Code Style Guild's camelCase rule) or need a hand-written mapper per entity with no type-safety benefit. |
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
  is `{ id, exerciseId }`.
- Items have their own `id`, so per-item data can be added later without
  restructuring. Examples: a target set count, a note, or allowing the
  same exercise twice.
- Embedding keeps a workout edit atomic and keeps the export shape
  simple. Workouts are small, so a separate join store would add nothing.

**`workout_sessions`** (history plus the in-progress session)

- `id`, `status: "in-progress" | "finished"`, `startedAt`, `finishedAt?`,
  `createdAt`, `updatedAt`
- `workoutId` is a reference that **may dangle**. History must outlive
  the deletion of its workout.
- `workoutName` is a **snapshot** taken when the session starts.
- `exercises`: an ordered array. Each entry is
  `{ exerciseId, exerciseName (snapshot), measurementKind (snapshot), restSec, done, sets[] }`.
- Each set is a discriminated union matching the exercise kind:
  - `{ kind: "load", loadKg, reps, done }`
  - `{ kind: "duration", durationSec, done }`
- Index: `exerciseIds` (multiEntry) and `startedAt`. Cheap now, and they
  let per-exercise history queries ("last time I did bench press", or
  charts later) avoid scanning every session.
- **Snapshots are deliberate.** History shows "what was actually done"
  (Brief, Review) even if the exercise or workout is later renamed,
  edited or deleted.
- **The in-progress session is persisted on every change**, not held only
  in memory. Android Chrome can discard a backgrounded tab mid-workout,
  and losing a half-finished session would break the core loop.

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
   `computeUpdatedDefaults(exercise, sessionExerciseEntries)` in
   `/lib/domain`.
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

**[REVISIT: rest-timer / workout-session]** Two open questions:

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
  sections 2 and 4.1: `dexie`, optionally `dexie-react-hooks`,
  `@serwist/next` + `serwist`, `zod`, and `fake-indexeddb` (dev). Testing
  and Code Style Guild defaults are already justified by those Guilds.
  Dependabot is enabled per the Security Guild.

## 7. Testing, CI and deploy

- **Testing/QA Guild defaults apply unchanged:**
  - Vitest, Testing Library and `user-event`.
  - `vite-tsconfig-paths` and an explicit `afterEach(cleanup)`.
  - Co-located tests.
  - 80% line coverage on `/lib`, with error and edge cases required.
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
- **CI:** the Ops/Infra Guild pipeline runs unchanged (branch/commit
  checks, install, lint, format, `tsc --noEmit`, `vitest --coverage`,
  gitleaks, `npm audit`, build, Lighthouse CI Accessibility ≥ 90 against
  the Preview URL).
  - If Serwist needs the webpack build, the Build step uses
    `next build --webpack` (section 2.1).
  - There is no `prisma migrate deploy` job.
- **Deploy:** Vercel, preview per PR, `main` goes to production, and
  rollback by promotion, all per the Ops/Infra Guild. Two notes:
  - Production deploys reach the phone only after the service-worker
    update cycle (section 2.1).
  - A rollback is subject to the DB `VersionError` handling in
    section 4.2.

## 8. Monitoring

- **`/api/health` is kept** (Monitoring Guild), returning
  `{ status: "ok" }`. It is excluded from the service worker. The uptime
  monitor (a one-time developer signup) polls it. That traffic comes from
  the monitor, not from the app, so criterion 8 is unaffected.
- **[DEVIATION — for the Checkpoint] `@vercel/analytics` and
  `@vercel/speed-insights` are not installed**, and `<Analytics />` /
  `<SpeedInsights />` are not rendered. Stated reasons from the Brief:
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

## 9. Deviations from Guild defaults (for the Checkpoint)

| # | Guild | Default | This Quest | Stated reason |
|---|---|---|---|---|
| D1 | Data | Vercel Postgres + Prisma (and its CI migration job, PITR backup, DB healthcheck, `DATABASE_URL`) | IndexedDB via Dexie on the device. Forward-only, versioned upgrades in `/lib/db`. Backup = JSON export + `persist()` | Brief: no backend, all data on device, fully offline, no network beyond own origin |
| D2 | Data, Modeling conventions | `snake_case` column names | camelCase record fields (store names remain plural `snake_case`) | No ORM mapping layer. snake_case would leak into all TS code or need hand-written mappers |
| D3 | Data, Modeling conventions | `created_at`/`updated_at` maintained by the database | `createdAt`/`updatedAt` set centrally by Dexie hooks in `/lib/db` | IndexedDB has no defaults or triggers. Hooks are the closest equivalent |
| D4 | Monitoring, Metrics | Install and render Vercel Analytics + Speed Insights at scaffold | Not installed | Criterion 8 (no requests while offline) and the no-data-exchange non-goal |

Not deviations, but **additions** for the Checkpoint to see: the `/hooks`
directory (section 3), `/lib/platform` and `/lib/backup` sub-structure,
the `connect-src 'self'` CSP header, Serwist for the service worker, and
static-routes-only routing (section 2.1).

**ADRs.** The Documentation Guild's ADR test, point 2, requires an ADR for
each deviation *once it is confirmed at a Checkpoint*. If the developer
confirms D1-D4, Artificer writes them during scaffold under `/docs/adr/`.
Suggested grouping:

- `0001` covers D1-D3 (on-device storage).
- `0002` covers D4 (no Vercel Analytics/Speed Insights).

None are written now, because nothing has been confirmed yet.

## 10. Decisions that may need revisiting (extensibility risks)

| Decision | Could be forced to change by | Why it is uncertain |
|---|---|---|
| Static routes + precached RSC payloads (section 2.1) | **pwa-offline-shell** | Offline App Router client navigation is the riskiest assumption. Fallback: single-route shell (only `/app` changes) |
| Serwist + its Next.js build integration (section 2.1) | **pwa-offline-shell** | Depends on the Next.js major version at scaffold. May force `next build --webpack` |
| No automatic `skipWaiting`, update prompt hidden during sessions (section 2.1) | **pwa-offline-shell**, **workout-session** | The exact update UX is a product call |
| Measurement as a two-variant discriminated union (section 4.3) | **exercise-management** | A forged Brief may want mixed measurements (for example weighted carries: load + duration) or reps-only. The union is extensible, but a *combined* kind would need a new variant plus a migration |
| Workout items embedded, `{ id, exerciseId }` only, no set count (section 4.3) | **workout-management**, **workout-session** | The Brief never says how many sets a session starts with. Target set count is likely to become a per-item field (an additive change) |
| Same exercise twice in a workout (allowed by the model) | **workout-management**, **workout-session** | If allowed, default write-back must aggregate across occurrences. `computeUpdatedDefaults` takes all entries for an exercise to keep that open |
| Deleting an exercise that workouts still reference (behaviour open) | **exercise-management**, **workout-management** | Block deletion, remove it from workouts, or soft-delete. History is unaffected either way (snapshots). Soft-delete would add an `archivedAt` field |
| Default write-back rule (section 4.3) | **workout-session** | Brief Open question 1 (independent highest reps vs reps of the heaviest set), and whether sets not marked done count. Isolated in one pure function so either answer stays local |
| Single in-progress session, persisted on every change (section 4.3) | **workout-session** | Whether more than one concurrent session or "resume vs discard" flows are needed |
| Timer state not persisted across reload (section 5) | **rest-timer** | Persisting `endsAt` is an additive optional field if wanted |
| Export includes the in-progress session; reminder thresholds 14/3 days (sections 4.4, 4.5) | **data-export-import** | Product details |
| History stored as embedded sets inside sessions, with an `exerciseIds` index (section 4.3) | **workout-history** (and the out-of-v1 charts) | Embedded sets are right for display and atomic writes. Heavy cross-session analytics might later want a derived per-set store, which can be built from existing data without changing the source shape |
| No Vercel Analytics (D4) | Any later need for usage metrics | Would need an offline-safe, same-origin-only design first |

When a `/quest-forge` invocation hits one of these tensions, it routes the
change back through the same Checkpoint channel as any other architecture
deviation, rather than working around this document silently.
