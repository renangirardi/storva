## Proposal: Handle the native `close` event, not Dexie's

**Guild**: Data (stack profile, `device-storage.md`)
**Context**: The profile says to handle `close`, but not how. In Dexie 4.4.7, `db.on("close")` fires
on every close, including the app's own, and before Dexie turns auto-open back on. A handler that
closes for good inside it is undone. Without a handler, the next query silently reopens the
database, or creates an empty, seeded one if the data was cleared.
**Proposed rule**: Handle `close` on the native connection (`backendDB()`), and close there with
`disableAutoOpen: true`. A test deletes the database after a forced close, then checks that a query
rejects and that the database is not created again. `fake-indexeddb` has `forceCloseDatabase()`;
it waits for open transactions instead of aborting them.
**Evidence**: storva, `/quest-forge database-close-handling`, 2026-12-25 (read in Dexie's source,
not run yet; confirm once the feature is built).
**Generalization test**: Any Quest that stores data with Dexie gets the same event order and the
same auto-open default, whatever its data.
**Status**: open
