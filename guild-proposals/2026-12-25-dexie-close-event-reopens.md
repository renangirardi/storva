## Proposal: Handle the native `close` event, not Dexie's

**Guild**: Data (stack profile, `device-storage.md`)
**Context**: The profile says to handle `close`, but not how. In Dexie 4.4.7, `db.on("close")` fires
on every close, including the app's own, and before Dexie turns auto-open back on. A handler that
closes for good inside it is undone. Without a handler, the next query silently reopens the
database, or creates an empty, seeded one if the data was cleared.
**Proposed rule**: After opening, **replace** `backendDB().onclose` with a handler that closes with
`disableAutoOpen: true`. Adding a listener next to Dexie's own handler is not enough: that one turns
auto-open back on. Also catch `InvalidStateError` in the `transaction` of a `dbcore` middleware and
close for good there, for a query that comes before the event or without one. A test deletes the
database after a forced close, then checks that a query rejects and that the database is not
created again. `fake-indexeddb` has `forceCloseDatabase()`; it waits for open transactions instead
of aborting them.
**Evidence**: storva, `/quest-forge database-close-handling`, 2026-12-25, run with Dexie 4.4.7:
`lib/db/watchForBrowserClose.test.ts`. With a listener instead of the replaced handler 5 tests
failed, and without the middleware 4 failed (Warden).
**Generalization test**: Any Quest that stores data with Dexie gets the same event order and the
same auto-open default, whatever its data.
**Status**: open
