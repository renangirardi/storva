# ADR 0011: Seed the default muscle groups once, in the version-change transaction

## Status
Accepted

Written by Artificer (fix pass for `muscle-group-management`), moved out of
`docs/architecture.md` to keep that file at 300 lines. Decided in the Feature Brief
`docs/features/muscle-group-management.md` (Herald Checkpoint, Q2, 2026-12-17).

Confirmed by the developer at /quest-forge, Artificer Checkpoint (fix pass), 2026-12-17.

## Context
The developer's eleven default muscle groups must exist on every device, whether the
database is created fresh or upgraded from version 1. They are user data afterwards: deleting
or renaming one must be permanent, so nothing may re-create them on a later start.

## Decision
- Eleven default groups are written once, inside the version-change transaction: by
  `populate` for a database created fresh at version 2 and by the `version(2)` `upgrade` for
  one coming from version 1. Both call one function, `seedDefaultMuscleGroups`
  (`lib/db/seedDefaultMuscleGroups.ts`).
- Dexie runs the table's `creating` hook inside both, so `createdAt` and `updatedAt` still come
  from the hooks.
- Seeded records are ordinary rows. Nothing re-creates a deleted or renamed one, and an import
  replaces the store without seeding.

## Consequences
- Easier: one code path, atomic with the schema change, no "has it been seeded" flag.
- Harder: a changed default list never reaches existing devices; that needs a new `version(n)`
  upgrade.
- Alternative rejected: seeding on every start when the store is empty, which would bring back
  groups the user deleted on purpose.
