# Feature Brief: history-pagination

> Status: approved at Herald Checkpoint (2026-12-16); open questions 1-11 at their defaults.

Written by Herald (Feature Brief Mode) during `/quest-forge history-pagination`. Backlog entry:
`docs/feature-backlog.md`, **history-pagination** ("Paginate `/history`, so a long history
isn't one very long screen."). It changes what `workout-history` decided in its criterion 8,
Open question 9 and "Out of scope" ("no paging: every entry is shown"). Criterion 1 below is
the line that authorises that change.

## Title
History pagination: `/history` shows finished workouts 20 at a time, with `Newer workouts` and
`Older workouts` links and a `Page <n> of <m>` line, and the page is part of the address.

## Context
This is the Quest Brief's "Review" capability. `/history` already lists every finished session.
This feature keeps that list usable after months of training by splitting it into pages, and
leaves the content of each entry unchanged.

**What exists today:**
- `app/history/page.tsx` renders `ScreenNav` (`Home`), the `h1` `History` and
  `components/HistoryList.tsx`. `HistoryList` takes `useHistoryEntries(db)`, a live query over
  `lib/db/listHistoryEntries.ts`, which reads every finished record, classifies each one
  (readable or unreadable) and sorts them with `sortHistoryEntries` in
  `lib/domain/historyEntry.ts`: newest `startedAt` first, ties by id ascending, entries without
  a usable `startedAt` last. It renders one `<ul>` with one `HistoryListItem` per entry, plus
  the loading, failed-read, empty and `Deleted from history.` states.
- `/history` reads no query parameter today, so `app/history/page.tsx` has no `<Suspense>`
  boundary. `/history/entry` reads `id` behind one (architecture 2.1).
- The service worker matches precached pages ignoring every query parameter except `_rsc`
  (`app/sw.ts`, `ignoreURLParametersMatching`). So `/history?page=2` is served from the
  precache offline, like `/history/entry?id=...` is.
- The existing tests asserting "every entry is listed" are
  `components/HistoryList.criteria.test.tsx`, test "lists all 200 of 200 finished sessions
  (criterion 8)" (lines 48-62), and `lib/db/listHistoryEntries.test.ts`, test "lists all 200 of
  200 finished records (criterion 8)" (lines 42-53).

**Modules this likely touches** (`docs/codemap.md`): `app/history/page.tsx` (a `<Suspense>`
boundary), `components/HistoryList.tsx`, a new `components/HistoryPager.tsx`, one new pure
module in `lib/domain/` (for example `historyPages.ts`), `components/Icon.tsx` (one new icon
name, `forward`), their tests, and a `docs/codemap.md` line. `lib/db/listHistoryEntries.ts`,
`hooks/useHistoryEntries.ts` and every entry, detail and delete component stay unchanged.

## Scope
1. **Pages of 20.** The full sorted list (`sortHistoryEntries`, unchanged) is cut into pages of
   20 entries: page 1 holds entries 1-20, page 2 holds entries 21-40, and so on. Every finished
   record counts as one entry in its sorted position, readable or unreadable. The number of
   pages is `max(1, ceil(entries / 20))`. Each page renders its entries in the same `<ul>` and
   `HistoryListItem` as today.
2. **Pager.** Shown only when there are 2 or more pages: a `<nav aria-label="History pages">`
   below the list, holding, in this order:
   - `Newer workouts`, a link to the previous page, with the existing `back` icon before the
     text. It is not shown on page 1. A link to page 1 is `/history`, not `/history?page=1`.
   - `Page <n> of <m>`, plain text, for example `Page 2 of 3`.
   - `Older workouts`, a link to `/history?page=<n+1>`, with a new `forward` icon (lucide
     `ArrowRight`) after the text. It is not shown on the last page.
   With one page there is no pager and no `Page 1 of 1` text.
3. **The `page` query parameter.** `/history` reads `page` from the address (`useSearchParams`
   behind a `<Suspense>` boundary whose fallback is the existing `Loading...` state, so the
   route still prerenders, architecture 2.1). The value is resolved by a pure function in
   `lib/domain/`, from every `page` value in the address and the entry count:
   - **Absent:** page 1, no message.
   - **Valid:** exactly one value, made only of digits with no leading zero (`1`, `2`, `17`),
     and not above the number of pages. That page is shown, with no message.
   - **Empty, malformed or repeated:** for example `?page=`, `?page=abc`, `0`, `-1`, `2.5`,
     `02`, `+2`, or `?page=2&page=3`. Page 1 is shown, with the message
     `The page in the address isn't valid, so page 1 is shown.`
   - **Too high:** digits only, no leading zero, above the number of pages. This includes a
     number too large for a JavaScript number, such as `99999999999999999999`. The last page
     is shown, with the message `That page doesn't exist, so page <p>, the last one, is shown.`,
     where `<p>` is the last page's number.
   Both messages are a `<p role="status">` above the list. They are not focused. They are never
   shown while the list is loading or after a failed read. The page never crashes, and the
   `of <m>` total is always the real number of pages, whatever the address says. Any other
   query parameter is ignored silently, as today. The address is never rewritten: after a
   fallback, it still shows what the user typed.
4. **Live updates.** The list stays a live query. When records are added, deleted or replaced
   (another window, an import), the current page is recomputed from the same address. Entries
   can move between pages. If the page shown no longer exists, the too-high rule of scope item 3
   applies: the last page is shown, with its message.
5. **Focus after a pager link.** When the user follows `Newer workouts` or `Older workouts`,
   focus moves to the link of the first entry on the new page, once that page shows. A page
   reached any other way (a reload, the browser's back or forward button, a typed address, or
   arriving from the detail page or Home) moves no focus. The `Deleted from history.` notice
   keeps its own focus rule (`workout-history` scope item 9).
6. **Existing links keep their target.** `Back to history` on `/history/entry`, Home's
   `History` link and the navigation after a delete still go to `/history`, so they show
   page 1. The browser's back button returns to the page the user came from, because that page
   is in the address.
7. **Pure logic.** Resolving the page and its message, and cutting the page out of the list,
   live in the new `lib/domain/` module. `HistoryList` and `HistoryPager` only wire and render.
8. **Data.** Nothing is stored or changed: no field, no `meta` key and no Dexie change. The
   page number exists only in the address. `listHistoryEntries` still reads every finished
   record. Paging happens after the sort, in memory.

## Out of scope
- **Entries themselves.** What a row or a detail shows, the sort order, unreadable items, and
  the loading, failed-read, empty and delete states belong to `workout-history`, unchanged. This
  feature only chooses which slice of the list is rendered.
- **`unreadable-session-records`** (planned) owns how unreadable session records appear in
  history and their Delete action. This feature only counts each such item as one entry in its
  sorted position. Undated unreadable items therefore land on the last page.
- **`data-export-import`** owns imports. An import that changes the number of entries is
  handled by scope item 4, and needs nothing from that feature.
- **`database-close-handling`** owns a database closed by the browser. Until then, `/history`
  keeps today's states and shows no pager or page message while loading.
- Reading only one page from IndexedDB (cursor or index paging in `lib/db`). Every finished
  record is still read and sorted in memory (Open question 9).
- Returning to the same page from `Back to history` or after a delete (Open question 3).
- A list of page numbers, `First` or `Last` links, a page-size setting, `Show more` or infinite
  scroll (Open question 1), search, filters, or grouping by month.
- Paging any other list (`/exercises`, `/workouts`, Home's Start list).
- Editing `docs/features/workout-history.md`: that Brief was approved. This Brief's
  criterion 1 records the change (Open question 10).

## Acceptance criteria
Fixtures are finished `workout_sessions` records that pass the session schema, for example
`historyPushDay` (`Push day`, `Bench press` 12.5 kg x 8, reps 1-100, load 0-500 kg in 0.25
steps), seeded directly, with `startedAt` stored as UTC `Z` ISO strings
(`workout-history` scope item 1). "45 sessions" means one per day, started at 09:00 local time
from 1 Jan 2026 to 14 Feb 2026.

1. **Pages and pager.** With 45 sessions:
   - `/history` lists 20 items, from `14 Feb 2026, 09:00` down to `26 Jan 2026, 09:00`. The
     `History pages` navigation shows `Page 1 of 3` and an `Older workouts` link to
     `/history?page=2`, and has no `Newer workouts` link.
   - `?page=2` lists `25 Jan 2026, 09:00` down to `6 Jan 2026, 09:00` (20 items), with
     `Newer workouts` linking to `/history`, `Page 2 of 3`, and `Older workouts` linking to
     `/history?page=3`.
   - `?page=3` lists `5 Jan 2026` down to `1 Jan 2026` (5 items), with `Newer workouts`
     linking to `/history?page=2` and no `Older workouts`.
   - Across the three pages, every session appears exactly once.

   **Authorised test change** (`workout-history` criterion 8, "all 200 are listed"): in
   `components/HistoryList.criteria.test.tsx`, test "lists all 200 of 200 finished sessions
   (criterion 8)" (lines 48-62), the assertion `toHaveLength(200)` on the list's items becomes
   20 for page 1, plus `Page 1 of 10`. The test title may change to match. What stays asserted
   in `lib/db/listHistoryEntries.test.ts` (lines 42-53, still `toHaveLength(200)`) is that all
   200 records are still read. No other existing assertion changes, except the count of
   names in `components/Icon.test.tsx`, 18 → 19 (Open question 7). *(test)*
2. **Boundaries.**
   - With 0, 1 or 20 sessions there is no `History pages` navigation and no `Page` text. 1 or
     20 sessions are all listed.
   - With 21 sessions, page 1 lists the 20 newest, and `?page=2` lists only the oldest, with
     `Page 2 of 2`.
   - With 20 readable sessions plus one finished record that the schema refuses (`reps: 0`,
     no valid `startedAt`, shown as `Unreadable workout`), page 1 lists the 20 readable ones
     and page 2 lists only the unreadable item. *(test)*
3. **The `page` parameter.** With 45 sessions:
   - No `page`, `?page=1` and `?page=3` show pages 1, 1 and 3, with no message.
   - Each of `?page=`, `?page=abc`, `?page=0`, `?page=-1`, `?page=2.5`, `?page=02`,
     `?page=+2` and `?page=2&page=3` shows page 1 and
     `The page in the address isn't valid, so page 1 is shown.` with `role="status"`.
   - `?page=4` and `?page=99999999999999999999` show page 3 and
     `That page doesn't exist, so page 3, the last one, is shown.`
   - In every case the navigation reads `of 3`, nothing throws, and `?page=2&id=x` shows page 2
     with no message.
   - With no sessions, `?page=2` shows `No finished workouts yet.` and
     `That page doesn't exist, so page 1, the last one, is shown.` *(test)*
4. **Live updates.**
   - While `/history?page=2` is open with 21 sessions, deleting one session in another window
     (a second database connection) switches the screen, without a reload, to page 1 with 20
     items and `That page doesn't exist, so page 1, the last one, is shown.`
   - While `/history` is open with 20 sessions, finishing a newer one in another window puts
     it first on page 1, without a reload, and the pager appears with `Page 1 of 2`. *(test)*
5. **Focus and links.**
   - Following `Older workouts` from page 1, then `Newer workouts` from page 2, leaves focus
     each time on the first entry's link of the page now shown (accessible name
     `Push day, <date and time>`).
   - Rendering `/history?page=2` directly moves no focus.
   - `Back to history` on `/history/entry` still has `href="/history"`.
   - After a delete, the app still lands on `/history` page 1 with `Deleted from history.`
     focused (`workout-history` criterion 31, unchanged). *(test)*
6. **Quality and device.**
   - The pager uses `styles/tokens.ts` values through `styles/controls.ts` (for example
     `iconNavLinkStyle`), its links meet `sizing.touchTarget`, and their icons are decorative.
   - `/history` and `?page=2` with 45 sessions pass the axe check.
   - The pager wraps without horizontal scrolling at 360 px.
   - All new text is English (Code Style Guild, "Language").
   - The `lib/domain` module meets the Testing/QA Guild's `/lib` coverage and edge-case rules.
   - On the installed app in airplane mode, after one online visit: typing or reloading
     `/history?page=2` and `/history?page=abc` loads the page, shows the right page or message
     for the device's data, with no Console errors and no failed requests.
   - One keyboard and screen-reader spot check of the pager is logged in
     `docs/accessibility.md`.

## Edge cases
- **Exactly 20 entries:** one page, no pager. **21:** page 2 holds one entry (criterion 2).
- **Ties on `startedAt` at a page boundary:** the id tie-break keeps the order stable, so no
  entry is shown twice or skipped across pages.
- **Entries move while a page is open:** a session finished elsewhere shifts every later entry
  one place down, so the first entry of page 2 can become the last of page 1. No message is
  shown, because the page still exists. A message appears only when the page vanishes
  (scope item 4).
- **The address after a fallback** keeps the user's value (`?page=9`) while page 3 and the
  message show. Reloading shows the same result. `Newer workouts` from there goes to
  `/history?page=2`, computed from the page shown, not from the address.
- **Huge or odd values:** `99999999999999999999` is too high, not malformed (criterion 3).
  `1e3`, ` 2` (encoded space), `２` (full-width digit) and `0x2` are malformed and show page 1.
  The value is never echoed on screen, so a very long one can't break the layout.
- **Unreadable entries:** they count as entries. Ones without a valid `startedAt` are last, so
  they are on the last page. A non-string-key item (not a link) still occupies a slot.
- **Loading or failed read:** `Loading...` or the alert only. There is no pager and no page
  message until the entries are known, so a valid `?page=3` is never reported as too high just
  because the list hasn't loaded yet.
- **Empty history with `?page=2`:** the empty text plus the too-high message (criterion 3).
  Plain `/history` with no entries shows only the empty text.
- **`Deleted from history.`** arrives only at `/history` without `page`, so it never appears
  together with a page message.
- **Offline reload of `/history?page=2`:** served from the precache because the service worker
  ignores every query parameter except `_rsc`. A force reload bypasses the service worker, as
  for every route (architecture 2.1).
- **Prerendered HTML:** shows the `Suspense` fallback (`Loading...`) until the client reads the
  address. It never shows page 1's pager before it knows the page.
- **Time zone change:** dates on rows change as today. Order and paging use stored instants,
  so pages don't change.
- **Shared data:** nothing is stored, so there is no ownership, value range or deletion
  policy. The pure page module is owned by this feature.

## Open questions / assumptions
Feature size was checked before writing (annex, "Feature size: one Artificer pass"): 6
criteria, one new `/lib/domain` module, no new route or screen, and no part usable alone. So
there is no split. Each item below is a proposed default for the Checkpoint to confirm or
override.

1. **Paging style.** *Recommended:* numbered pages in the address (`?page=n`) with
   `Newer workouts` / `Older workouts` and `Page n of m`. The browser's back button then
   returns to the same page, and a reload keeps it. Alternatives: a `Show more` button that
   appends 20 more (no address change, but leaving to a detail and coming back resets to the
   first 20), or a row of page-number links (crowded at 360 px).
2. **Page size.** *Recommended:* 20 (about three phone screens of three-line rows).
   Alternatives: 10 or 30.
3. **Where `Back to history` and a delete land.** *Recommended:* `/history`, page 1, unchanged,
   with the browser's back button as the way back to a deeper page. Alternative: carry the page
   into the detail link (for example `/history/entry?id=...&page=3`) so both return to it. That
   adds a second parameter, with its own invalid-value rules, to `/history/entry`.
4. **Invalid or too-high `page`.** *Recommended:* fall back (page 1, or the last page) and say
   so in a status message, as the Guild requires ("says what it ignored"). Alternatives: fall
   back silently, or show a "page not found" text with no list.
5. **Address after a fallback.** *Recommended:* leave it as typed. Alternative: replace it with
   the page shown (`router.replace`), which would make the message disappear on reload.
6. **Focus after `Newer` / `Older`.** *Recommended:* the first entry's link on the new page.
   Alternatives: the `h1`, or the `Page n of m` text.
7. **Pager icons.** *Recommended:* the existing `back` icon before `Newer workouts`, and a new
   `forward` icon (lucide `ArrowRight`, nineteen icon names) after `Older workouts`, like the
   other icon links. Alternative: text-only links, with no `Icon.tsx` change.
8. **Pager placement.** *Recommended:* below the list only. Alternative: also above the list,
   at the cost of a duplicate `nav` landmark that needs two different labels.
9. **Reading every record.** *Recommended (assumption):* keep reading and sorting all finished
   records, then slice in memory. The goal is a shorter screen, not a faster read, and
   unreadable records without a date must still sort last, which an index cursor can't do. If
   a long history becomes slow to load, a later backlog entry can page in `lib/db`.
10. **`workout-history` Brief left as is.** *Recommended:* don't edit the approved
    `docs/features/workout-history.md`. Its criterion 8, Open question 9 and "paging" in
    "Out of scope" are superseded by this Brief's criterion 1. Alternative: add a dated
    "superseded by `history-pagination`" note there, if you give the go-ahead.
11. **Device check with a short history.** *Assumption:* criterion 6's airplane-mode check
    needs no particular amount of data. With fewer than 21 entries, `?page=2` shows the
    too-high message, which still proves the route loads offline. Seeing real page 2 content on
    the phone waits until the history has 21 entries; the automated tests cover it until then.
