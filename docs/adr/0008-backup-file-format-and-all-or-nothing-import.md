# ADR 0008: Backup file format and an all-or-nothing import

## Status
Accepted

Decided by Loremaster at `/quest-embark` in `docs/architecture.md`, section 4.5; the
developer approved it at the Loremaster Checkpoint. Moved here when that file was cut to 300
lines (`/quest-adopt` upgrade to Guilds 0.1.35, 2026-12-03). The export is built
(`data-export`), and so is the import (`data-import`). See the amendments below.

Confirmed by the developer at /quest-adopt, Loremaster Checkpoint, 2026-12-03 (moved; first approved
at /quest-embark).

## Context
The Brief's backup is a JSON export of all data, and an import that replaces all data after
confirmation (criterion 4), so the data survives a wipe or a move to a new device. A file
outlives the app version that wrote it, and the Dexie schema changes over time, sometimes only
in its indexes. A failed import must never leave half-replaced data.

## Decision
- **Envelope:** `{ format: "storva-export", schemaVersion: <int>, exportedAt, appVersion,
  data: { exercises, workouts, workoutSessions } }`.
  - `format` lets the app reject an unrelated JSON file early.
  - `schemaVersion` starts at `1`.
- **Two separate version numbers.** The export `schemaVersion` is **independent of** the
  Dexie DB version. Index-only DB changes do not touch the export format.
  - Each export-format bump adds one pure migration step `vN → vN+1` in `/lib/backup`.
  - Import migrates older files forward to the current version, then validates.
  - A file with a **newer** `schemaVersion` than the app understands is rejected with a
    visible message ("this backup was made by a newer version of storva").
- **Import pipeline**, all pure `/lib` code except the final write:
  1. Check the size limit.
  2. `JSON.parse`, then validate the envelope.
  3. Migrate forward.
  4. Validate the full data with the domain Zod schemas, plus referential checks (session
     and workout item IDs are well-formed; dangling `exerciseId`s are allowed, as they are in
     the live DB).
  5. Ask for explicit user confirmation ("replace all data").
  6. In **one transaction**, clear `exercises`, `workouts` and `workout_sessions` and
     bulk-insert the imported records.
  - Any failure before step 6 leaves existing data untouched. A failure inside step 6 rolls
    the transaction back.
  - `meta` is not touched, except that `lastExportAt` is left as it was.
- **Export:** read all three stores in one read transaction, then serialize. The file is
  delivered as a Blob download named `storva-backup-YYYY-MM-DD.json`.
- **Timestamps** are ISO 8601 strings everywhere (DB and export). They are readable in the
  JSON and sort correctly as index keys.

## Consequences
- Easier: DB changes that leave the exported shape alone never break old backup files.
- Easier: an import either fully applies or leaves the existing data as it was.
- Harder: a change to an exported record shape may need a Dexie upgrade, an export-format
  migration, or both, each with its own test.
- Left to the `data-export` and `data-import` Briefs: whether an *in-progress* session is included
  in the export (current default: yes, since it is a record in `workout_sessions`) and the exact
  size limit.

## Amendment (2026-12-24, `data-export`)
Approved by the developer with that Feature Brief (`docs/features/data-export.md`), at the Herald
Checkpoint. It adds to the decision above, which was written before `muscle_groups` existed:

- `data` has a fourth required array, `muscleGroups`: `data: { exercises, workouts,
  workoutSessions, muscleGroups }`.
- The export reads, and the import replaces, **four** stores: `exercises`, `workouts`,
  `workout_sessions` and `muscle_groups`.
- A session in progress is exported.
- The date in the file name is device-local; `exportedAt` in the file is UTC.

The size limit of an imported file is still left to the `data-import` Brief.

## Amendment (2026-12-24, `data-import`)
Approved by the developer with `docs/features/data-import.md`. It settles what was left open:
- **Size limit:** 50 MB (52,428,800 bytes). A bigger file is refused without being read.
- **A file may contain** repeated names and links to missing records, as the live database may, but
  no offset timestamps (only `Z` is written) or `id` twice in one store. One damaged record refuses
  the whole file. Unknown fields are dropped.
- **As built:** no migration step until format version 2. After the confirmation, one `rw`
  transaction over the four data stores clears them and adds the records it described, without
  reading the file again, keeping `id`, `createdAt` and `updatedAt`. `meta` is not part of it.
  Other open windows are not locked or reloaded. In one window, export and import exclude each
  other (`hooks/useExportImportLock.ts`).
