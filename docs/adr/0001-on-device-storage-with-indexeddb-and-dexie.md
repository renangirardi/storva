# ADR 0001: On-device storage with IndexedDB and Dexie

## Status
Accepted

Confirmed by the developer at the Loremaster Checkpoint of `/quest-embark`
(deviations D1, D2 and D3 in `docs/architecture.md`, section 9).

## Context
The Data Guild's defaults assume a server-side relational database: Vercel
Postgres with Prisma, migrations applied by a CI job, provider point-in-time
recovery, a database check in `/api/health`, a `DATABASE_URL` secret,
`snake_case` columns mapped by Prisma, and `created_at`/`updated_at`
maintained by the database.

The Quest Brief rules all of that out for storva:

- "No cloud sync or server-side storage. There is no backend."
- "All data stays on the device."
- Every capability must work fully offline, including after a restart in
  airplane mode (acceptance criteria 2 and 3).
- The app must make no network request except to its own origin, and none
  while offline (acceptance criterion 8).

A server database cannot meet any of these. The data still has to survive
restarts, evolve its schema safely across app versions, and support an
atomic "replace everything" import, so the choice of on-device store matters.

Alternatives considered (`docs/architecture.md`, section 4.1):

- **localStorage**: synchronous, capped at a few MB, no transactions, no
  schema versioning.
- **Raw IndexedDB or `idb`**: workable, but version upgrades and multi-store
  transactions would be hand-rolled.
- **SQLite-WASM over OPFS**: a heavy WASM payload for personal-scale data.

## Decision
**D1. Storage engine.** All user data lives in the browser's IndexedDB on the
device, accessed through Dexie. Dexie gives declared, versioned schema
upgrades, atomic multi-store transactions and live queries with little code.

- The database module is `lib/db/storvaDatabase.ts`. Object stores keep the
  Data Guild's plural `snake_case` names: `exercises`, `workouts`,
  `workout_sessions`, `meta`.
- Dexie's `db.version(n)` history in that module is the committed migration
  history. It is append-only and forward-only: a shipped `version(n)` block is
  never edited, and every upgrade gets a test that seeds data at version `n`,
  opens at `n + 1` and checks the result (run against `fake-indexeddb`).
- The rollback analogue of expand/contract: older code meeting a database
  already at a newer version gets Dexie's `VersionError`. The app must catch
  it, show a blocking "reconnect to update" message, and never write or try to
  downgrade. Schema changes prefer additive steps.
- Backup is the Brief's JSON export/import plus `navigator.storage.persist()`,
  not provider recovery. The export format carries its own `schemaVersion`,
  independent of the Dexie version.
- There is no migration CI job, no database healthcheck and no connection
  string. `/api/health` stays the plain Monitoring Guild route and
  `.env.example` lists no variables.

**D2. Field naming.** Record fields are camelCase (`createdAt`,
`defaultLoadKg`, `workoutId`). Only store names stay `snake_case`. With no
ORM mapping layer, stored objects are the TypeScript objects, so `snake_case`
fields would either leak into all TypeScript code against the Code Style
Guild, or need a hand-written mapper per entity with no type-safety benefit.

**D3. Timestamps.** IndexedDB has no column defaults or triggers. Every
record in `exercises`, `workouts` and `workout_sessions` gets
`createdAt`/`updatedAt` (ISO 8601 strings) from Dexie `creating`/`updating`
hooks installed centrally in `lib/db`, never from call sites. The clock is
injected so tests stay deterministic. The `creating` hook fills a timestamp
only when the record has none, because an import must restore the original
timestamps for the export/import round trip (acceptance criterion 4) to be
lossless. The `updating` hook always overwrites `updatedAt`. `meta` is
key-value device state and carries no timestamps.

## Consequences
- Easier: the app works fully offline with no server state, meets criterion
  8 by construction, and the import is a single Dexie transaction that either
  fully replaces the data or rolls back.
- Easier: types, stored shape and export shape are the same camelCase
  objects, with Zod schemas in `lib/domain` as the single source of truth.
- Harder: there is no server-side backup. Data loss protection depends on the
  user exporting, and on Chrome granting persistent storage. The app has to
  surface both (warning and export reminder, `docs/architecture.md` 4.4).
- Harder: rollback safety is enforced by app code (`VersionError` handling)
  and test discipline, not by a migration tool.
- Harder: timestamps are only as trustworthy as the hooks. A write that
  bypasses Dexie (none exists today) would bypass them, and an import may set
  any timestamp it carries.
- Forecloses: multi-device sync and any server-side query over user data,
  unless a later Quest Brief adds a backend, which would need a new ADR.
