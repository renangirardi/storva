# ADR 0004: Detect a newer database before Dexie opens it

## Status
Accepted

Made by Artificer while implementing `pwa-offline-shell`. Confirmed by the
developer at the Artificer Checkpoint of `/quest-forge pwa-offline-shell`.

## Context
`docs/architecture.md` (section 4.2) and the `pwa-offline-shell` Feature Brief
(scope item 7, criterion 18) expect a database written by newer code, for
example after a Vercel rollback, to surface as Dexie's `VersionError`. The app
must then block, and never write, downgrade or delete.

Dexie 4.4 does not surface that error. When IndexedDB rejects the open with
`VersionError`, Dexie retries without a version and opens the database at its
installed version. If the installed schema then lacks a store or index that
the older code declares, Dexie bumps the native version and patches the schema
in. That is a structural write to data the older code does not understand.
This was confirmed against `fake-indexeddb`: a database at version 2 opened
"successfully" with code that declares version 1.

## Decision
`lib/db/openStorvaDatabase.ts` checks the installed version itself:

1. Before Dexie opens anything, it reads the installed version with
   `indexedDB.databases()`. If that is higher than the declared one
   (`version(n)` is native version `n * 10`), it closes the Dexie instance for
   good and reports `newer-version`, without ever opening a connection.
2. After opening, it compares `db.backendDB().version` with the declared
   version. This is a fallback for browsers without `indexedDB.databases()`,
   and for the unlikely case where another window upgraded the database in
   between. On a mismatch, it closes the connection for good and reports
   `newer-version`. Because Dexie has already opened the database by then,
   this check detects a newer database but cannot prevent Dexie's schema
   patch (see Consequences).
3. A `VersionError`, bare or wrapped in Dexie's `OpenFailedError`, is still
   classified as `newer-version`.

Every path that does not report `open` closes the instance with
`close({ disableAutoOpen: true })`, so no later query can quietly reopen it.

## Consequences
- Easier: where `indexedDB.databases()` is available (including Chrome on
  Android, the target platform), the rollback case blocks as designed and the
  database's stores and records are left untouched (verified in headless
  Chrome and against `fake-indexeddb`).
- Known limitation: on browsers without `indexedDB.databases()`, only the
  post-open check runs. If the newer installed schema lacks a store or index
  this code declares, Dexie bumps the native version (for example 20 to 21)
  and patches the schema in before the check reports `newer-version`. The app
  still blocks and closes the connection for good afterwards, but that
  structural write is not prevented. This is accepted rather than engineered
  around, because the target platform has `indexedDB.databases()`.
- Harder: future Dexie upgrades must keep `db.verno * 10` as the native
  version mapping. The upgrade tests that later schema versions add will catch
  a change.
- In the rare race in point 2, Dexie's schema patch could already have run
  before the post-open check. That needs another window to upgrade the database
  in the milliseconds between the pre-check and the open.
