# Feature Brief: database-close-handling

> Status: approved by the developer at the Herald Checkpoint, 2026-12-25.

Written by Herald (Feature Brief Mode), 2026-12-25. Backlog entry: `docs/feature-backlog.md`,
**database-close-handling**. It also resolves row 1 of `docs/conformance.md`.

## Title
Say so when the browser closes the database.

## Context
The Quest Brief's "Keep" capability holds all data on the device, where the browser can still close
the database, for example when site data is cleared. The Data Guild (`client-side-persistence.md`)
asks for a visible blocked state and a log entry when that happens; today storva has neither.

**What happens today** (read in the code and in Dexie 4.4.7, `node_modules/dexie/dist/dexie.mjs`;
nothing was run):
- Dexie handles the browser's `close` event itself: it closes with auto-open left **on** (4578-4580,
  6094-6098). Nothing in storva is told.
- The next query then reopens the database silently (6021-6028). If the data was deleted, Dexie
  creates an **empty** database, seeds the eleven default muscle groups and re-runs every live query
  (4643-4656). So the likely result is an app that turns empty with no explanation, and accepts new
  records. This reopen also skips the version check of ADR 0004.
- `Loading...` forever is the other result: a live query ignores `DatabaseClosedError` and reports
  nothing (6357). It needs a database closed for good while a screen is still shown.

Modules it touches (`docs/codemap.md`): `lib/db/openStorvaDatabase.ts`, `hooks/useDatabaseGuard.ts`
and `components/DatabaseBlockedMessage.tsx`. No schema, route, token or dependency changes.

## Scope
1. **Detect it.** When the browser closes the open connection, storva closes the database for good.
   From then on no read, write or live query reopens or recreates it in this page.
2. **Block.** Every route shows the existing blocked screen (`DatabaseBlockedMessage`) with a new
   reason, instead of its content. The text is one paragraph:

   > The browser closed storva's storage, so your last change may not be saved. Reload to continue.
   > If your data is missing after that, import a backup in Settings.

   It has one button, `Reload`, which reloads the page as the updated-elsewhere screen does.
3. **Never automatic.** storva doesn't reload, reopen the database or import by itself.
4. **Only for a close by the browser.** storva's own closes don't show it: leaving the page,
   `Check again`, a newer database, a failed open, and an upgrade or deletion from another window.
   Those keep the screens they have today.
5. **Log** one `error`, `Database closed by the browser`, with an empty context.
6. **The update banner** keeps today's rule for a blocked database: it shows if an update is waiting
   and `Later` wasn't tapped, even if a workout was in progress.

**What the user loses, and sees after `Reload`**

| At the close | Result |
| --- | --- |
| A workout in progress | Stored values stay, if the data does. An unsaved typed value is lost |
| A running rest timer | Stops without a beep, lets the screen sleep, doesn't come back (ADR 0009) |
| A save, delete or finish | Its screen or dialog goes. It was stored fully or not at all |
| An import | All old or all new data, never a mix. Its result message isn't seen |
| An export, before the download | No file |
| An export, after it | The file is good. Its date may not be stored: the reminder may show early |

| After `Reload` | What the user sees |
| --- | --- |
| The data is still there | The same route and data. On `/session`, the workout resumes |
| The data was cleared | An empty app with the default muscle groups. Settings can import a backup |
| It was cleared, and offline | Chrome's offline page: the app's offline copy was cleared too |
| The database can't be opened | The existing `storva can't open its storage on this device.` |

**What earlier Briefs hand over**

- `focus-on-unavailable-controls`, an action that never ends: covered when the browser closed the
  database, as the button or dialog goes. **Not covered:** one that hangs with the database open.
- `workout-history` and `history-pagination`: covered. The blocked screen replaces the list, the
  entry and the pager.
- `data-export`, `data-import` and `export-reminder`: covered, as in the tables above.
- `unreadable-session-records` and `unreadable-muscle-group-records`: covered by the same screen,
  with nothing specific to damaged records.

**Documents changed with the code** (Artificer), without adding lines to files near their limit:
`docs/conformance.md` row 1 and note 1 become `done`; `docs/architecture.md` 4.2 and
`docs/codemap.md` are edited in place; the `PENDING` row "Blocking message" in
`docs/accessibility.md` names this reason too.

## After approval
Added 2026-12-25; the approved text is unchanged.
- **The service worker updater changed too**, accepted by the developer at the Artificer Checkpoint.
  Clearing site data removes the service worker (seen in desktop Chromium), and the updater took
  that as an update and reloaded at once, hiding the message (against scope item 3).
  `lib/platform/createServiceWorkerUpdater.ts` now reloads only when there is a new controller.
- **A query on a connection that is already closing** (second edge case) doesn't rely on the
  `close` event: `lib/db/watchForBrowserClose.ts` also closes for good when opening a transaction
  throws `InvalidStateError`.
- Chrome on Android is still not verified (criterion 6, manual check).

## Out of scope
- Saying that data was lost, or recovering it. storva can't tell why the database was closed.
- A message on the empty app after `Reload` (question 3).
- Keeping typed values or the rest timer across the reload.
- A connection Dexie reopened itself after the page came back from the browser's back/forward cache
  (question 5).
- The `failed` screen, which still offers no action, and the updated-elsewhere text, which another
  window deleting the database also shows today.
- **`blocked-screen-brand-mark`** owns the look of the blocked screen's heading.
- **`update-banner-focus-clearance`** owns a focused control hidden under the update banner.
- **`platform-level-failure-tests`** owns moving existing tests from Dexie to the platform API.

## Acceptance criteria
"The browser closes the database" is simulated with `forceCloseDatabase` from `fake-indexeddb`, on
the native connection (`backendDB()`). Criteria 1 and 2 must be seen failing on today's code.

1. **Closed for good.** After the browser closes the database and it is then deleted, a read, a
   write and a transaction on the same `StorvaDatabase` all reject, `isOpen()` is `false`, and
   `indexedDB.databases()` doesn't list `storva`. The caller is told exactly once.
2. **Blocked screen.** With Home and with `/history` shown in `AppShell`, the close replaces the
   screen with one `alert` holding the exact text of scope item 2 and one button, `Reload`. No
   `Loading...` is shown. Activating the button calls the reload action once, and nothing else does.
3. **Our own closes.** Unmounting, another window upgrading or deleting the database, a newer
   database (also after `Check again`) and a failed open neither show the new text nor log its line.
   Their existing tests pass unchanged.
4. **During a workout.** On `/session` in `AppShell`, with a load typed but not saved and the rest
   timer running, the close shows the blocked screen. When the timer's end time passes, nothing
   beeps, and the wake lock is released. The stored session is unchanged. Mounting the app again
   resumes it with the stored load and an idle timer.
5. **During other work.** This replaces, for a close by the browser only, the failure messages that
   `data-import`, `data-export` and the save and delete Briefs define: the user sees the blocked
   screen instead.
   - With a delete dialog open and its action pending, no dialog is left, and the page is usable.
   - With an import's transaction aborted and the connection then closed, the four stores hold
     exactly the old records.
   - With an export's read aborted and the connection then closed, no download starts.
6. **Around it.**
   - With an update waiting, the banner shows under the blocked screen, also with a workout in
     progress, and its `Reload` activates the update.
   - The first Tab after the close reaches the blocked screen's `Reload`, also when a text field or
     a dialog had focus; Enter activates it. The new reason passes `vitest-axe`.
   - The close logs scope item 5's line once. No later line holds a record's value or name.
   - `eslint-suppressions.json` gets no new entry or higher count.
   - Manual, before or after shipping, in Chrome with remote debugging: clear the site data in
     DevTools with `/session` open. The message shows, TalkBack reads it, and `Reload` while online
     opens an empty app where a backup can be imported. Record what differs from the assumptions.

**Existing tests.** None needs to change. `BackupImport.failures.test.tsx` closes the database under
the screen without `AppShell`, so its message stays. If another test fails, Artificer reports it.

## Edge cases
- **Dexie's own `close` event is not enough, and is a trap.** It fires on every close, ours too
  (6063-6064). It also fires before Dexie turns auto-open back on (6095-6096), so closing for good
  inside it is undone, and calls itself again. The native connection's `close` event has neither
  problem.
- **A query in the moment before the event.** A transaction on a connection that is already closing
  throws `InvalidStateError`, and Dexie then reopens the database itself (1195-1201, 4707-4717). The
  old connection's event must still block the app and close the new connection. An empty database
  may exist by then; it is the one `Reload` would create.
- **Pending work.** Its promises may reject or never settle. Neither may leave a dialog, a busy
  button or an unhandled rejection. Leaving `/session` still tries to save the typed value; it is
  refused and logs today's `Saving a workout session change failed`, with the error name only.
- **The connection closes while the database is being created or upgraded.** The open fails and
  shows the existing `failed` screen.
- **An event for an attempt that is over** (unmounted, or after `Check again`) changes nothing.
- **Two windows.** Each shows its own message. One that reloads creates the new database; the other
  stays blocked until its own `Reload`.
- **The app was in the background.** The screen is blocked when the user comes back.
- **The whole app is killed**, for example by clearing Chrome's data in Android's settings: there is
  no event, and the next launch is the empty app.
- **Two buttons named `Reload`** show when an update is waiting, as on the updated-elsewhere screen.
  Both reload.
- **`fake-indexeddb` differs from a browser:** its forced close waits for open transactions instead
  of aborting them. Tests for work in progress abort the transaction first (criterion 5).

## Open questions / assumptions
The Brief is written on the recommended answers.

1. **What does the button do?** *Recommended: reload the page.* It also registers the service worker
   again if that was cleared. *Alternatives:* reopen the database in place (`Check again`), which
   would work offline until the next launch but leave the app without its offline copy; or reload
   automatically, which would hide what happened and drop typed values unseen.
2. **Is the text right?** *Recommended: as in scope item 2.* It says what is known, and makes the
   missing data conditional. *Alternative:* shorter, `The browser closed storva's storage. Reload to
   continue.`, without the backup hint.
3. **Explain the empty app after `Reload`?** *Recommended: no.* It looks the same as a first launch,
   and everything that could tell them apart was cleared too. *Alternative:* a permanent
   `Have a backup? Import it in Settings.` on an empty Home, as its own backlog entry.
4. **Move focus to `Reload`?** *Recommended: no*, as on the other blocked screens: the alert is
   announced, and Tab reaches the button. *Alternative:* focus it, for all reasons at once; a key
   being typed at that moment could then press it.
5. **Accept the back/forward cache limit?** *Recommended: yes.* When the page enters that cache
   Dexie closes the database, and reopens it on return (6512-6531). A later close by the browser
   would then behave as today. It needs leaving storva for another page in the same window and
   coming back. *Alternative:* watch every connection Dexie opens, which also covers this.

Verified, by reading only:
- Everything said above about Dexie 4.4.7, `fake-indexeddb` and storva's code.
- After a close with `disableAutoOpen: true`, Dexie rejects later queries (6018-6025, 6086-6092).

Verified by running plain IndexedDB in desktop Chromium 159 (DevTools protocol, 2026-12-25):
- Clearing the site data with the page open fires `close`, and the page is neither closed nor
  reloaded. An open transaction is aborted first (`UnknownError`).
- A connection the page had already closed gets no `close` event when the data is cleared later.

Assumptions, not verified (criterion 6's manual check covers the first):
- Chrome on Android does the same, and doesn't close or reload the app instead.
- `close` still fires if Dexie closes the connection while the browser is already closing it (the
  second edge case). The run above suggests it may not: Artificer handles that moment without
  relying on it, or reports why it can't.
- The browser doesn't fire `close` when the page calls `close()`, as the IndexedDB standard says.
- Clearing site data also removes the service worker and its caches (`pwa-offline-shell` says so).

**Size check: one Artificer pass.** Six criteria, no new `/lib` module or screen, and no part that
could ship on its own.
