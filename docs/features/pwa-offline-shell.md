# Feature Brief: pwa-offline-shell

Written by Herald (Feature Brief Mode) during `/quest-forge pwa-offline-shell`.
Backlog entry: `docs/feature-backlog.md`, **pwa-offline-shell**. Awaiting
Herald's Checkpoint.

## Title
PWA offline shell: installability, offline app shell, update prompt,
persistent storage and the database-open guard.

## Context
Every capability in the Quest Brief must work in airplane mode on an
installed Android PWA, and the data must not be evicted (Quest Brief, Scope
"Keep" and acceptance criteria 1, 2, 3, 5 and 8). This feature is the
foundation that the other backlog features run inside. It makes the
existing scaffold (`app/manifest.ts`, `app/sw.ts`, `serwist.config.mjs`,
`SerwistProvider` in `app/layout.tsx`, `lib/db/storvaDatabase.ts`) behave
correctly as a product: installable, offline, safely updatable, and safe
against storage and schema-version problems.

## Scope
What this feature delivers. Structural decisions come from
`docs/architecture.md` sections 2.1, 4.2 and 4.4, and are not repeated here.

1. **Installability.** The existing web app manifest and icons meet Chrome
   on Android's install criteria. The installed app opens standalone from
   the home-screen icon. Installation uses Chrome's own "Install app" /
   "Add to Home screen" menu entry. There is no custom install button.
2. **Offline app shell.**
   - Every prerendered route is precached: its HTML and RSC payload. This
     covers the routes this feature creates and, automatically, every
     static route later features add.
   - Cold launches, in-app navigation and hard reloads all work with no
     network, including routes with a query string (the `?id=` pattern
     from architecture section 2.1).
   - A navigation to an unknown path shows the app's own "Page not found"
     page, both online and offline, never Chrome's offline error page.
   - `/api/*` is never cached (already configured in `app/sw.ts` and
     `next.config.ts`; this feature keeps it that way).
3. **Settings screen (`/settings`), "Storage and offline" section only.**
   The route is created here. It shows:
   - **Offline use**: `Ready` when an active service worker controls the
     page, otherwise `Not ready yet. Open storva once while online.`
   - **Persistent storage**: `Granted`, `Not granted` or `Not supported`.
   - **App version**: the `package.json` version plus a build identifier
     (the short commit SHA of the deployed build, or `dev` locally), so the
     developer can see which build is running after an update.

   The Backup (export/import) section of this screen belongs to
   `data-export-import`.
4. **Minimal navigation.** Home gets a link to Settings. Links to other
   screens are added by the features that create them.
5. **Update check and update prompt.**
   - **When the app checks.** The app checks for a new version at launch,
     and when it returns to the foreground if at least 60 minutes have
     passed since the last check. It checks only while `navigator.onLine`
     is `true`. The browser's own built-in update checks are left as they
     are.
   - **The banner.** When a new service worker is installed and waiting,
     a non-modal banner appears at the bottom of every screen. It reads
     `A new version of storva is ready.` and has two buttons, `Reload` and
     `Later`.
   - **`Reload`.** The app first checks again that no workout session is
     in progress. Then it tells the waiting worker to activate, and
     reloads once the new worker takes control. Any other open storva
     window (for example a browser tab next to the installed app) also
     reloads at that point.
   - **`Later`.** Hides the banner for the rest of this app run. It
     appears again on the next launch if the update is still waiting.
   - **Suppression during a workout.** The banner is never shown while any
     `workout_sessions` record has `status: "in-progress"`. It appears
     without a restart once no such record remains.
   - **Never automatic.** There is no automatic `skipWaiting` and no
     automatic reload (`skipWaiting: false` and `reloadOnOnline={false}`
     stay as they are).
6. **Persistent storage.**
   - **On every launch**, the app calls `navigator.storage.persisted()`.
     If that returns `false`, it calls `navigator.storage.persist()`.
   - **Stored result.** The outcome is written to the `meta` store under
     the key `storagePersistence`, as
     `{ persisted: boolean, supported: boolean, checkedAt: <ISO 8601> }`.
     That key is the contract `data-export-import` reads for its reminder
     threshold.
   - **Warning when not persisted.** This covers a denied request, a
     missing API, and an API call that throws. In that case:
     - Home shows a compact banner with no dismiss control. It reads
       `Storage is not persistent — the browser may clear your data.
       Export a backup regularly.` and links to `/settings`.
     - `/settings` shows the same text as a warning that cannot be
       dismissed.

     Both disappear on the first launch where storage is persisted.
7. **Database-open guard.** The app opens the database once, at app level,
   before any screen reads or writes data, and handles these failures:
   - **Database newer than the code** (Dexie `VersionError`, for example
     after a Vercel rollback). Every route shows a blocking message:
     `Your data was saved by a newer version of storva. Connect to the
     internet and reopen storva to update.` It has a `Check again` button
     that retries opening the database. The app never writes, never tries
     to downgrade, and never deletes the database.
   - **Any other open failure.** Every route shows a blocking message,
     `storva can't open its storage on this device.`, plus the error name.
     There are no writes.
   - **Database upgraded from another window** (a `versionchange` event).
     This window closes its connection and shows a blocking message,
     `storva was updated in another window. Reload to continue.`, with a
     `Reload` button.
   - **While the database is opening**, screens show a short loading state
     instead of empty data.
8. **Pure logic in `/lib`, browser adapters in `/lib/platform`, thin hooks
   in `/hooks`** (architecture section 3). This covers:
   - whether to show the update banner;
   - the persistence request flow and banner visibility;
   - sorting database-open errors into the three cases above.

## Out of scope
Deliberate boundary with `data-export-import`, which is a minimum-scope
call by Herald, to be confirmed at the Checkpoint:
- **The whole export reminder.** That covers its thresholds (14 and 3 days
  are proposed in architecture 4.4), `lastExportAt`, snooze behaviour, its
  wording, its Home placement and its link to Export. It is tagged
  `[REVISIT: data-export-import]` and needs `lastExportAt`, which only
  export writes. This feature only provides the `storagePersistence` meta
  value the reminder will read.
- **Export and import themselves**, and the Backup section of `/settings`.
- Pointing the persistence banner at Export instead of Settings. That is
  for `data-export-import` to change once Export exists.

Other features' work:
- Exercise, workout, session, timer and history screens or logic. This
  feature reads only the `status` field of `workout_sessions` records. The
  session schema and the resume-session flow belong to `workout-session`.
- Any Dexie schema change. The database stays at `version(1)`, and `meta`
  already exists.

Minimum-scope calls for this iteration (Herald's own):
- A custom in-app "Install" button (`beforeinstallprompt`), manifest
  screenshots, app shortcuts and share target.
- An online/offline status indicator. The app behaves the same either
  way, and the Quest Brief forbids "offline" screens.
- Any recovery action from the newer-version block beyond the message and
  `Check again` (no "wipe data" or "downgrade" button).
- Building the single-route fallback from architecture section 2.1. It is
  only built if the static-route approach fails, and then only via the
  Checkpoint (see Open questions).

Stated by the developer in the Quest Brief:
- Push notifications, background sync and periodic background sync (no
  notifications in v1).
- Delivering updates while offline.
- Verified support for iOS, desktop or browsers other than Chrome on
  Android.

## Acceptance criteria
"Device" means Chrome on the developer's Android phone, checked through
remote debugging where DevTools is mentioned. Criteria marked *(test)* are
verified by Sentinel's automated tests rather than on the device.

**Installability**
1. On the device, the production URL offers Chrome's "Install app" entry.
   DevTools' Application > Manifest panel shows no installability errors.
   The installed app launches from its home-screen icon, named `storva`,
   in a standalone window with no address bar.

**Offline shell**
2. After the installed app has been opened once online and `/settings`
   shows `Offline use: Ready`, the following all work in airplane mode:
   - a cold launch from the home-screen icon renders Home;
   - Home → Settings → Home through in-app links;
   - a hard reload on `/`, `/settings` and `/settings?probe=1` renders each
     page.

   During this, Chrome's offline error page never appears, the Console
   shows no errors, and the Network panel shows no failed requests.
3. Navigating to `/does-not-exist` shows the app's own "Page not found"
   page with a link to Home. This holds online and in airplane mode.
4. Offline, a request to `/api/health` fails with a network error and is
   not answered from any cache. Cache Storage contains no `/api/` entry.
   Online, the response is `{ "status": "ok" }` with
   `Cache-Control: no-store`.
5. `/sw.js` is served with `Cache-Control: no-cache`, and every page
   response still carries `Content-Security-Policy` with
   `connect-src 'self'`. This is a regression check on the existing
   `next.config.ts`.
6. Under `next dev`, or before a service worker controls the page,
   `/settings` shows `Offline use: Not ready yet. Open storva once while
   online.` *(test for the not-controlled case)*

**Network (Quest Brief criterion 8)**
7. In airplane mode, using Home and Settings for two minutes, including
   backgrounding and foregrounding the app, produces no request that
   reaches the network. Every Network-panel entry is served by the service
   worker, and the app makes no update check while `navigator.onLine` is
   `false`. *(test for the update-check gating)*
8. Online, the app checks for an update at launch and on returning to the
   foreground, at most once per 60 minutes. Every request goes to the
   app's own origin. *(test for the 60-minute throttle, with an injected
   clock)*

**Update prompt**
9. After a new deploy, with no in-progress session, the banner
   `A new version of storva is ready.` with `Reload` and `Later` appears
   on whichever screen is open. It appears within one launch or one
   foreground return while online. The old version keeps running until the
   developer acts.
10. Tapping `Reload` reloads the app exactly once. Afterwards `/settings`
    shows the new build identifier and the banner is gone.
11. Tapping `Later` hides the banner until the next launch. On the next
    launch it shows again if the update is still waiting.
12. While any `workout_sessions` record has `status: "in-progress"`, the
    banner is not shown on any screen, even when an update is waiting.
    Once that record is gone or no longer in progress, the banner appears
    without a restart. *(test with `fake-indexeddb`; on the device, a
    record can be seeded through DevTools > Application > IndexedDB until
    `workout-session` exists)*
13. If an in-progress session appears after the banner is shown, tapping
    `Reload` does not reload. The banner hides instead. *(test)*
14. No code path activates a waiting worker or reloads the page without a
    user tap. The only exception is another storva window reloading after
    the developer tapped `Reload` (scope item 5). *(test and review)*

**Persistent storage (Quest Brief criterion 5)**
15. On the device, in the installed app,
    `await navigator.storage.persisted()` returns `true` in the DevTools
    console, and `/settings` shows `Persistent storage: Granted`.
16. On every launch, `meta` holds `storagePersistence` with `persisted`,
    `supported` and `checkedAt`, matching the latest check. `persist()` is
    called only when `persisted()` returned `false`. *(test with a stubbed
    `navigator.storage`)*
17. When storage is not persisted, Home shows the persistence banner with
    the exact text in scope item 6, no dismiss control, and a link to
    `/settings`. `/settings` shows the same text, with no way to dismiss
    it. "Not persisted" covers a denied request, a missing
    `navigator.storage`, and a call that throws. When storage is
    persisted, neither appears. A grant on a later launch removes both.
    *(test for all four cases)*

**Database-open guard**
18. With an existing `storva` IndexedDB database at a higher version than
    the app declares, every route shows only the newer-version blocking
    message (exact text in scope item 7) and `Check again`. The database's
    stores and records are unchanged afterwards, and it is not deleted. If
    a new service worker is waiting, the update banner is still shown,
    because the session check cannot run. *(test with `fake-indexeddb`)*
19. Any other database-open failure shows
    `storva can't open its storage on this device.` and the error name,
    and makes no writes. *(test)*
20. When another window upgrades the database, this window shows
    `storva was updated in another window. Reload to continue.` with a
    working `Reload` button. *(test)*

**Quality**
21. All new UI uses `styles/tokens.ts` values and meets the UX/Frontend
    Guild's accessibility baseline. This includes the `vitest-axe`
    assertions in each new component's tests and a Lighthouse
    Accessibility score of at least 90.
    - The update and persistence banners use `role="status"`.
    - The blocking messages use `role="alert"`.
    - All buttons are native `<button>` elements.
    - The update banner and the blocking message are new interactive
      patterns. Each gets one screen-reader and keyboard spot check,
      logged in `docs/accessibility.md`.
22. All UI text is in English, per the Code Style Guild's "Language"
    rule. The decision logic in scope item 8 lives in `/lib` and meets the
    Testing/QA Guild's `/lib` coverage and edge-case rules.

## Edge cases
- **First launch interrupted.** The device goes offline before the first
  precache finishes. `Offline use` stays `Not ready yet`. The next online
  launch completes it, and nothing is half-served.
- **Slow or flaky network ("lie-fi").** Precached routes are served from
  cache first, so a slow network never delays a launch or navigation.
- **App fully closed while an update is waiting.** On the next launch, the
  browser may activate the new worker by itself. No banner is shown, and
  `/settings` shows the new build. This is expected. It is not an
  interruption, because nothing was running. A session that was in
  progress must survive this (the session data is persisted; schema
  compatibility is a migration concern of later features).
- **Several deploys in a row.** A newer worker replaces the one waiting.
  Only one banner is shown, and `Reload` goes to the newest version.
- **Two storva windows open** (the installed app and a Chrome tab):
  - The suppression check reads the database, so a session running in
    either window suppresses the banner in both.
  - When `Reload` is tapped in one window, both windows reload.
- **A rollback deploy.** An update can deliver older code than the
  database version. That leads to the newer-version block (criterion 18).
  Once the developer redeploys a newer version and the phone is online,
  the update banner (shown even in the blocked state) resolves it.
- **Persistence granted later.** Chrome's grant depends on engagement, so
  a later launch can flip the state from not persisted to persisted. The
  banners disappear on that launch. The reverse can happen too, if site
  settings are reset. The banners then reappear.
- **`navigator.storage` missing or throwing.** Treated as not persisted,
  and recorded with `supported: false` when the API is missing.
- **Query-string and `_rsc` requests.** `?id=…` routes match their
  precached HTML. RSC payload requests (`_rsc`) never receive HTML. This
  is the existing `ignoreURLParametersMatching` setting; criterion 2 keeps
  it honest.
- **Next.js `<Link>` prefetches** while offline must be served by the
  service worker and must not fail. Criteria 2 and 7 cover this.
- **The site-data clear needed for Quest Brief criterion 4.** Clearing
  site data also removes the service worker and the `meta` store. The
  next online launch behaves like a first launch, and persistence is
  requested again.
- **Development mode.** The service worker is disabled under `next dev`
  (existing `disable` flag). The shell must not error when there is no
  service worker.

## Open questions / assumptions
Product calls the architecture left open. Herald proposed each default
below; please confirm or change them at this Checkpoint.

1. **Update prompt form.** A non-modal bottom banner on every screen, with
   `Reload` and `Later`. `Later` lasts until the next launch. It is not
   snoozed for a set time and not shown again in the same run. (The
   alternatives are a modal dialog, or showing the banner only on Home.)
2. **"In a workout" means a `workout_sessions` record with
   `status: "in-progress"`.** The check is not tied to being on the
   `/session` route, and the rest timer is not checked separately. This is
   the contract `workout-session` must honour by writing that status.
   **Assumption:** a session that was started and left unfinished
   suppresses updates indefinitely. Recovering from that (resume or
   discard) is a `workout-session` call.
3. **Update checks.** At launch, and on returning to the foreground at
   most once per 60 minutes, only when `navigator.onLine` is `true`. The
   60-minute interval is Herald's choice.
4. **Persistence warning placement and dismissal.** A compact banner on
   Home only, not on every screen. It cannot be dismissed, which follows
   architecture 4.4. It links to `/settings` until Export exists. The
   wording is the architecture's own.
5. **Boundary with `data-export-import`.**
   - This feature owns the persistence request, the
     `storagePersistence` meta value, the persistence warning and the
     "Storage and offline" section of `/settings`.
   - `data-export-import` owns everything about the export reminder,
     including the stricter threshold when storage is not persisted, plus
     the Backup section and retargeting the banner link to Export.
6. **Newer-version behaviour.**
   - A full-screen block on every route, with no read-only mode. Reading
     data would need the newer schema, which this code does not know.
   - A `Check again` button retries opening the database.
   - The update banner is still allowed in this state.
   - There is no wipe or downgrade option.
7. **Settings shows the app version and build identifier.** Herald added
   this so that criterion 10 ("the new version is running") can be
   checked. How the identifier is injected at build time (for example
   Vercel's commit SHA) is Artificer's choice. It is not a secret.
8. **No custom install button and no online/offline indicator.** Both are
   minimum-scope calls. Chrome's own install entry is enough for Quest
   Brief criterion 1.
9. **Persistence may be denied on the device (architecture
   `[REVISIT: pwa-offline-shell]`).** If Chrome does not grant persistence
   to the installed app, criterion 15 here and Quest Brief criterion 5
   fail, even though the warning behaves as designed. The developer would
   then decide whether to accept the warning plus export as enough. That
   would mean amending an approved Quest Brief criterion, which has no
   defined Guild process yet (Product/Ideation Guild, "Out of scope").
10. **Static routes offline (architecture `[REVISIT: pwa-offline-shell]`).**
    **Assumption:** the scaffold's headless-Chrome probe (recorded in
    `guild-proposals.md`) holds on the real device. If criterion 2 fails
    on the device in a way the static-route design cannot fix, Artificer
    stops and raises the single-route fallback at its Checkpoint. It does
    not switch silently. The Serwist/Turbopack question is already
    settled: configurator mode works without `--webpack`.
11. **Quest Brief coverage.** This feature fully covers Quest Brief
    criteria 1 and 5, and criterion 8 for the screens that exist so far.
    It covers criteria 2 and 3 only as the offline and persistence
    foundation. Their full end-to-end pass needs the other backlog
    features.
