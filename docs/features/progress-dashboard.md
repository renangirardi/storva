# Feature Brief: progress-dashboard

> Status: approved (Herald Checkpoint, 2026-12-18, after the revision pass).

Written by Herald (Feature Brief Mode) during `/quest-forge progress-dashboard`. Backlog entry:
`docs/feature-backlog.md`, **progress-dashboard** ("A dashboard with how often the user trains
and the average load increase, in %, per muscle group"). At the size check the developer
approved a split (2026-12-18): this Brief is slice 1, training frequency only; the load increase
is `progress-load-increase` (`planned`). The developer also chose: numbers only, no charts (the
Quest Brief is amended, Open question 1); "how often" counts workouts (Open question 2); the
window is the last 4 weeks (Open question 3). At the Checkpoint the developer asked for: rows
ordered by count, a new Progress accent, and groups at 0 hidden (Open questions 4 and 7).

## Title
Progress dashboard: a `/progress` screen, reached from Home, showing how many workouts were
done in the last 4 weeks, overall and per muscle group, with the weekly average.

## Context
The Quest Brief's "Review" goal shows what was done, session by session. This feature adds the
first view across sessions, so the developer sees how often each muscle group gets trained. It
reads what `workout-history` (finished sessions), `muscle-group-management` (groups) and
`exercise-muscle-groups` (each exercise's `muscleGroupIds`) already store.

**What exists today:**
- `workout_sessions` records follow `workoutSessionSchema` (`lib/domain/workoutSession.ts`).
  A finished one has `startedAt`, `finishedAt`, optional `finishedBy` (`finish` or `expiry`)
  and `exercises[]`, each with `exerciseId` and `sets[]` holding `done`. Finishing needs at
  least one done set; an expired session with no done set is deleted, not finished. An expired
  session's `finishedAt` is when expiry ran, possibly days after `startedAt`.
- The history contract (`lib/domain/historyEntry.ts`): `isFinishedRecord` (status
  `finished`) and `classifyHistoryRecord` (readable or unreadable, never throws), used by
  `lib/db/listHistoryEntries.ts`. History says `No finished workouts yet.` when empty.
- `exercises` records are read as stored by `listExercises`; `exerciseMuscleGroups`
  (`lib/domain/exerciseMuscleGroups.ts`) treats an absent or malformed `muscleGroupIds`, and
  an `id` with no group, as nothing. `listMuscleGroups` / `useMuscleGroupList` give groups A-Z
  (`sortByName`, built on `compareNames` in `lib/domain/compareNames.ts`: a fixed `en`
  collator ignoring case, then the exact text). Group names are unique ignoring case.
  Live screens use `hooks/useLiveQuery.ts` (`loading`, `ready`, `failed`).
- Home's Main nav (`app/page.tsx`, `NAV_LINKS`) has four links: Workouts, Exercises, History,
  Settings, each with an area accent and icon. Area screens such as `app/history/page.tsx` show
  `ScreenNav` (`Home`) and an `h1` with `areaTitleStyle(<accent>)`. `components/Icon.tsx` has
  twenty-one names. Every route is precached automatically (ADR 0003).
- `styles/tokens.ts` has four area accents, Tailwind 400 shades: `accentWorkouts` `#fbbf24`
  (amber), `accentExercises` `#34d399` (emerald), `accentHistory` `#38bdf8` (sky),
  `accentSettings` `#a78bfa` (violet). `ui-palette-refresh` (Open question 8) says a new area
  adds its own token and a contrast pair; `styles/tokens.test.ts` checks every `accent*` key
  at 4.5:1 or more on `background` and `surface`.

**Modules this likely touches** (`docs/codemap.md`): a new `lib/domain/trainingFrequency.ts`
(pure rules and text); a new reader in `lib/db/` (e.g. `readTrainingFrequencyInputs.ts`); a new
`hooks/useTrainingFrequency.ts`; new `components/ProgressScreen.tsx` (and a row part if needed
for size); a new `app/progress/page.tsx`; `app/page.tsx`; `components/Icon.tsx`;
`styles/tokens.ts`; their tests; `docs/codemap.md`.

## Scope
1. **The rules (pure, `lib/domain/trainingFrequency.ts`; owned by this feature and reused by
   `progress-load-increase`).** A function takes `now` (ms), the readable finished sessions,
   the exercises as stored and the muscle groups, and returns the figures below.
   - **Window**: the last 4 weeks, exactly 28 × 24 h back from `now`: a session is in it when
     `now − 2 419 200 000 ms ≤ startedAt ≤ now`. Fixed milliseconds, so time zones and
     daylight saving never move it. `startedAt`, not `finishedAt`, dates a workout, because
     an expired session's `finishedAt` can be days later.
   - **Overall**: every readable finished session in the window counts once.
   - **Per muscle group (attribution)**: a session counts once for a group when at least one
     done set belongs to an exercise whose **current** `muscleGroupIds` holds that group's
     `id`, however many such sets or exercises it has. An exercise linked to several groups
     gives full credit to each. Consequences, as decided for `exercise-muscle-groups` (its
     Open question 2): sets of a deleted exercise count toward no group; an exercise with no
     groups counts toward the overall figure but no group; regrouping an exercise moves its
     whole history; an `id` with no group, or a malformed `muscleGroupIds`, is ignored
     (`exerciseMuscleGroups` semantics).
   - **Group rows**: one row per group whose count is above 0; a group at 0 has no row.
     Order: count, highest first; equal counts A-Z by `compareNames` on the name; then by
     `id` (only reachable through imported data, since names are unique). The function also
     says whether any muscle group exists, so the screen can tell "no groups" from "all at 0".
   - **Not counted**: the number of distinct exercises with at least one done set in a
     window session that count toward no group (deleted, or linked to no existing group).
   - **Never counted**: in-progress sessions, sessions outside the window (including a
     `startedAt` after `now`), sets not done.
   - **Weekly average**: count ÷ 4, shown with one decimal, halves rounded up (1 → `0.3`,
     3 → `0.8`, 5 → `1.3`, 10 → `2.5`, 0 → `0.0`). Computed in tenths with integers (round
     count × 10 ÷ 4 to an integer, then divide by 10) so no binary rounding error shows.
   - **Figures text**: `<count> in the last 4 weeks · <average> per week` (` · ` is a middle
     dot between spaces). No plural forms are needed.
2. **The reader and hook.** One read transaction over `workout_sessions`, `exercises` and
   `muscle_groups` returns: readable finished sessions (`isFinishedRecord` then
   `classifyHistoryRecord`, as history reads them, logging unreadable ones the same way), the
   number of unreadable finished records, every exercise as stored, and the groups A-Z. A
   `useTrainingFrequency(db, now = Date.now)` live query recomputes when any of the three
   tables changes, taking `now` at each run. A database error gives the `failed` state; it is
   never reported as unreadable. No Dexie version change and no new index (`version(2)`
   stays).
3. **The Progress accent.** `styles/tokens.ts` gains `accentProgress: "#f472b6"` (Tailwind
   pink 400), placed after `accentHistory`, under the existing "One accent per area" comment.
   It is a hue none of the four accents, `primary` (orange) or `danger` (red) uses. It
   measures 6.6:1 on `background` and 5.7:1 on `surface` (Open question 4); the test is
   authoritative. Used only where the other accents are: the Home nav edge and icon, and the
   `/progress` `h1`.
4. **The `/progress` route.** Static, no query parameters (any given is ignored). Metadata title
   `Progress | storva`; `ScreenNav` with `Home` only; one `h1` `Progress` in
   `areaTitleStyle(colors.accentProgress)`. Home's Main nav gains a `Progress` link to
   `/progress` after `History`, with the `accentProgress` edge and a new `progress` icon name
   in `components/Icon.tsx` (lucide `TrendingUp`, class `lucide-trending-up`) in that accent.
   Nav order: Workouts, Exercises, History, Progress, Settings.
5. **The screen, with data.** Under the `h1`, in this order:
   - an `h2` `All workouts`, then one line with the overall figures text;
   - an `h2` `By muscle group`, then a list with the group rows in Scope item 1's order: the
     group's name on its first line, its figures text on the second. When groups exist but
     every one is at 0, instead of the list: `No muscle groups trained in the last 4 weeks.`;
   - when the not-counted number is above 0, a line
     `Exercises not counted toward any muscle group: <n> (no muscle groups, or deleted).`;
   - when the unreadable number is above 0, a line `Unreadable workout records skipped: <n>.`
   The three notes are plain paragraphs (not alerts). Names render as React text.
6. **The other states.**
   - Loading: `Loading...`. Failed read: `Couldn't load your progress. Reload storva to try
     again.` as `role="alert"`.
   - No readable finished session at all (ever): `No finished workouts yet.` instead of both
     sections, plus the unreadable note when that number is above 0.
   - Finished sessions exist but none in the window: the normal screen, `All workouts` at
     `0 in the last 4 weeks · 0.0 per week`, and `By muscle group` with the all-at-0 message.
   - No muscle groups: under `By muscle group`, `No muscle groups yet.` and a link
     `Manage muscle groups` to `/settings/muscle-groups` instead of the list; `All workouts`
     still shows. This takes precedence over the all-at-0 message.

## Out of scope
Boundaries with other backlog features:
- **`progress-load-increase`** (`planned`, slice 2 of the approved split) owns the average load
  increase in % per muscle group on this same screen. It reuses Scope item 1's window,
  attribution rules and code, and adds its own section; it must not change this slice's
  figures, row order or hiding rule.
- **`unreadable-session-records`** owns records whose `status` is neither `in-progress` nor
  `finished`; this screen neither counts nor notes them (history does not either).
- **`data-export-import`** owns imported data; this screen only reads what is stored.
- **`workout-history`** keeps `/history` unchanged; the screen does not link to entries.
- **`workouts-exercise-badges`** and other users of `accent*` tokens: unchanged; nothing else
  takes `accentProgress` in this slice.

Decided by the developer (2026-12-18):
- Charts, graphs or any graphical visualization: numbers and text only (Quest Brief amended).
- Load or volume figures of any kind (slice 2).
- Listing groups at 0 (they are hidden), or an A-Z order (rows go by count).

Minimum-scope calls for this iteration (Herald's own):
- A choice of window (other periods, calendar weeks or months), or week-by-week history.
- Counting sets, volume or time instead of workouts; partial credit across groups.
- Snapshotting muscle groups into sessions (attribution follows current links, as decided).
- Filtering, a user-chosen sort, a toggle to show hidden groups, or tapping a group to see
  its workouts.
- Gamification (streaks, goals), per the Quest Brief.
- The figures refreshing on their own while the screen stays open (Edge cases).
- Any Dexie schema change, index or stored statistic.
- Accents on anything other than the Home link and the `/progress` `h1`.

## Acceptance criteria
Fixture: `now` = `2026-12-18T10:00:00.000Z` (window start `2026-11-20T10:00:00.000Z`);
`fake-indexeddb` with the eleven seeded groups. Criterion 1 is unit tests, 2 unit tests with
the database, 3-5 component tests unless marked; "device" means Chrome on the developer's
Android phone, in the installed app.

**Worked example** (used by criteria 1 and 4). Exercises: `Bench press` (load) linked to
`Peito` and `Tríceps`; `Push-up` (load) linked to `Peito`; `Squat` (load) linked to
`Quadríceps`, `Glúteos` and one UUID with no group; `Plank` (duration) stored without
`muscleGroupIds`. Sessions, all valid by `workoutSessionSchema`, `startedAt` given:
- A, finished, `2026-12-17T18:00:00.000Z`: `Bench press` with 3 done sets, `Plank` 1 done set.
- B, finished, `2026-12-10T18:00:00.000Z`: `Bench press` with no set done, `Squat` 1 done set.
- C, finished, `2026-12-03T18:00:00.000Z`: `Bench press`, `Push-up` and an exercise since
  deleted (`Row`), each with 1 done set.
- D, finished by expiry, `2026-11-26T18:00:00.000Z`, `finishedAt` `2026-11-28T08:00:00.000Z`:
  `Bench press` 1 done set.
- E, finished, `2026-11-20T10:00:00.000Z` (the window start): `Squat` 1 done set.
- F, finished, `2026-11-20T09:59:59.999Z`: `Bench press` 1 done set (outside).
- G, in progress, `2026-12-18T09:00:00.000Z`: `Squat` 1 done set (never counted).
- H, a `status: "finished"` record without `exercises` (unreadable).

Expected: overall 5 (A, B, C, D, E) → `5 in the last 4 weeks · 1.3 per week`; exactly four
group rows, in this order: `Peito` 3 (A, C, D; C once despite two exercises) and `Tríceps` 3
→ `0.8 per week`, then `Glúteos` 2 and `Quadríceps` 2 (B, E) → `0.5 per week` (count first,
so `Peito` precedes `Glúteos`; ties A-Z); the other seven groups are at 0 and have no row; not
counted 2 (`Plank`, `Row`); unreadable 1.

1. **Rules.** The pure function given the worked example's readable sessions returns exactly
   the expected figures and rows above. Also: a session with `startedAt` 1 ms after `now` is
   excluded; the weekly average text for counts 0, 1, 2, 3, 5, 10 and 57 is `0.0`, `0.3`,
   `0.5`, `0.8`, `1.3`, `2.5` and `14.3`; after `Squat`'s `muscleGroupIds` is changed to
   [`Costas`'s `id`], the rows are `Peito` 3, `Tríceps` 3, `Costas` 2 and nothing else
   (history moves); with `Push-up`'s `muscleGroupIds` stored as `"Peito"` (not an array),
   `Peito` stays 3 and not counted is 3; two groups with the same name and count come in `id`
   order; with only F, no rows and "groups exist" true; with no groups, "groups exist" false.
2. **Reader and hook.** With the worked example stored, the reader returns sessions A-F as
   readable (G excluded as in progress), 1 unreadable (H, logged as history logs it), four
   exercises and eleven groups; the database stays at `verno` 2. With the hook mounted,
   storing a new finished session at `2026-12-18T09:30:00.000Z` with a `Push-up` done set
   raises overall to 6 and `Peito` to 4, the first row, with no remount; renaming `Peito` to
   `Chest` keeps it first at 4, and linking `Plank` to `Abdômen (Core)` adds a last row
   `Abdômen (Core)` at 1 and gives not counted 1, each with no remount. A failing read gives
   `failed`.
3. **Accent, route and Home link.** Changes `ui-palette-refresh` criterion 1 (fourteen colours
   become fifteen) and the Home tests of `ui-palette-refresh` criterion 4, `ui-icons-navigation`
   criterion 3 and `workout-history` criterion 1 (four links become five, each its own accent).
   `colors.accentProgress` is `#f472b6` and reaches 4.5:1 on `background` and on `surface`.
   `/progress` has the title `Progress | storva`, a `ScreenNav` whose only link is `Home` to
   `/`, and one `h1` `Progress` coloured `colors.accentProgress`. Home's Main nav lists
   `Workouts`, `Exercises`, `History`, `Progress`, `Settings`; `Progress` links to
   `/progress`, has the `accentProgress` edge and one `lucide-trending-up` icon in that accent
   before its label; the five edges are five different colours. Only these existing assertions
   change: in `styles/tokens.test.ts`, 6-23 ("fourteen" becomes "fifteen"; the object gains
   `accentProgress: "#f472b6"` after `accentHistory`) and 49-66 (gains `accentProgress` on
   `background` and on `surface` at `TEXT`); in `app/page.test.tsx`, 15-33 (five links,
   `["Progress", "/progress"]` after History, `Progress` in the label loop, title "four"
   becomes "five"), 35-40 (gains `["Progress", colors.accentProgress]` after History), 65
   (`toBe(4)` becomes `toBe(5)`; title unchanged), 70-75 (gains `["Progress",
   "lucide-trending-up", colors.accentProgress]` after History), 99-104 (gains `Progress`
   after `History`), 132 (`toBe(4)` becomes `toBe(5)`), 180-189 (title and list gain
   `Progress` after `History`; 190-192 stay); in `components/Icon.test.tsx`, `ICON_CLASSES`
   (17-39) appends `["progress", "lucide-trending-up"]` and 184-186, 202 and 207 go from
   twenty-one / 21 to twenty-two / 22. Every other assertion stays.
4. **Screen with data.** With the worked example stored, `/progress` shows `All workouts` /
   `5 in the last 4 weeks · 1.3 per week`; under `By muscle group` exactly four rows in this
   order: `Peito` and `Tríceps` at `3 in the last 4 weeks · 0.8 per week`, then `Glúteos` and
   `Quadríceps` at `2 in the last 4 weeks · 0.5 per week`; no other group name appears; then
   `Exercises not counted toward any muscle group: 2 (no muscle groups, or deleted).` and
   `Unreadable workout records skipped: 1.` Without `Plank`, `Row` and H, neither note is
   shown.
5. **Other states.** Before the read resolves: `Loading...`. A failed read: `Couldn't load your
   progress. Reload storva to try again.` as `role="alert"`. No session stored: `No finished
   workouts yet.` and no `h2`. Only H stored: `No finished workouts yet.` and `Unreadable
   workout records skipped: 1.` Only F stored: `All workouts` shows `0 in the last 4 weeks ·
   0.0 per week`, `By muscle group` shows `No muscle groups trained in the last 4 weeks.` and
   no list. Only A with `Bench press` unlinked from all groups: `1 in the last 4 weeks · 0.3
   per week`, the same all-at-0 message, and the not-counted note at 2. All groups deleted
   directly in the database, with A stored: `All workouts` shows `1 in the last 4 weeks · 0.3
   per week`, and `By muscle group` shows `No muscle groups yet.` and a `Manage muscle groups`
   link to `/settings/muscle-groups`, without the all-at-0 message.
6. **Quality and device.** New UI uses `styles/tokens.ts` and `styles/controls.ts`; the Home
   link and `Manage muscle groups` are at least `sizing.touchTarget` tall; every state in
   criteria 4 and 5 passes the existing `vitest-axe` check; heading order is `h1` then `h2`;
   all UI text is English; coverage meets the Testing/QA Guild threshold. On the device, after
   updating from the current build and in airplane mode: Home shows `Progress` with its pink
   edge, the screen opens with the developer's real data, and finishing a workout then opening
   `Progress` raises `All workouts` by one. *(manual on the device for the last sentence)*

## Edge cases
- **Screen left open across the window edge.** Figures are recomputed only when one of the
  three tables changes or the screen is opened again; a workout can stay counted for a while
  after it turns 28 days old. Accepted (no timer).
- **A group drops to 0** (its last workout leaves the window, or its exercises are
  regrouped): its row disappears on the next recompute; when it was the last row, the
  all-at-0 message replaces the list.
- **Ties.** Equal counts go A-Z by `compareNames` (case ignored, so `costas` sits with
  `Costas`); a rename can therefore move a row among its equals, never past a higher count.
- **Device clock changes.** A session whose `startedAt` is after `now` is not counted until
  `now` passes it; one moved far back simply falls out of the window. Nothing crashes.
- **Same exercise group twice in one session** (two exercises, both `Peito`): the group counts
  once for that session (session C).
- **Session with done sets only on ungrouped or deleted exercises**: counts overall, no group;
  if no other session trains a group, the all-at-0 message shows with the not-counted note.
- **Exercise record that fails `exerciseSchema` for another field**: only its `id` and
  `muscleGroupIds` are read, with `exerciseMuscleGroups` semantics; it never crashes the
  screen. Showing it as unreadable is `unreadable-exercise-records`.
- **Many groups or long names** (40 characters, dozens of groups): rows wrap
  (`wrapTextStyle`); the list just grows.
- **Unicode and markup in group names** (`<b>Chest</b>`, `Glúteos`): shown as React text.
- **Large counts** (hundreds of sessions in 28 days via import): integers, no cap; text stays
  `<n> in the last 4 weeks · <avg> per week`.
- **Workout in progress**: never counted, even with done sets; it counts once finished.
- **Rollback to the previous build**: no stored change, so nothing to undo; `/progress`
  becomes the not-found page and the token disappears with the build.

## Open questions / assumptions
**Decided by the developer at the size check (2026-12-18):**
1. **Charts.** Numbers and text only; the Quest Brief's "Left out of v1" line is amended so
   charts, graphs and graphical visualizations stay out (Herald, 2026-12-18).
2. **What "how often" counts.** Workouts: a finished workout counts once per group it trained.
3. **Window.** The last 4 weeks, as count plus per-week average with one decimal.

**Decided by the developer at the Herald Checkpoint (2026-12-18):**
4. **Accent.** Progress gets its own new accent, `accentProgress`, not History's. The Quest
   Brief's "Look" list of areas is amended to include Progress. Herald chose the value
   `#f472b6` (Tailwind pink 400, the same 400 step as the other accents): ratios by the
   WCAG 2 formula in `testing/colors.ts`, 6.6:1 on `background` and 5.7:1 on `surface`
   (above violet's 6.4/5.6, the lowest today). Any other hue only needs criterion 3's
   contrast test to pass and must differ from the four existing accents. Icon: lucide
   `TrendingUp` (Herald, unchanged).
7. **Groups at 0 are hidden; rows go by count, highest first.** The developer's words
   (translated): "Workouts appear in order of how many times they were done, not
   alphabetically" and "Groups at 0 stay hidden". Herald's tie-break: A-Z by `compareNames`,
   then `id`. Herald's wording when groups exist but all are at 0:
   `No muscle groups trained in the last 4 weeks.`

**Herald's assumptions, written into the Brief above** (not changed at the Checkpoint):
5. **Which timestamp dates a workout.** `startedAt` (expiry can push `finishedAt` days later).
   Alternative: `finishedAt`.
6. **Window edges.** Inclusive at both ends, fixed 28 × 24 h in ms. Alternative: 28 local
   calendar days (today plus the 27 before), which follows the phone's time zone.
8. **Full credit per linked group**, no splitting across an exercise's groups.
9. **Notes** for not-counted exercises and unreadable records, shown only when above 0;
   wording as in Scope item 5. Alternative: no notes (silently different totals).
10. **Empty states** and their wording, including `Manage muscle groups` reused from the
    exercise form.
11. **No refresh timer** while the screen is open (Edge cases).

**Herald notes** ("no Guild coverage — used judgment"):
12. **Rounding** half up on tenths, computed in integers; counts ÷ 4 only ever end in .0, .25,
    .5 or .75, so this decides 0.25 → `0.3` and 0.75 → `0.8`.
13. **Size.** Six criteria; one new route and screen; one new `/lib/domain` file plus one
    reader in `lib/db`; one new token (new files in existing folders, as
    `exercise-muscle-groups` counted them). At the limit: any addition belongs in
    `progress-load-increase` or a new slice.
14. **Docs follow-up.** `docs/codemap.md` (feature line, entry point `/progress`, Icon name
    count) is Artificer's; `docs/codemap.md` is at its 150-line limit, so it must shorten
    elsewhere in the same change. No ADR expected (no schema change; a new accent follows
    `ui-palette-refresh` Open question 8). `docs/features/ui-palette-refresh.md` still says
    "fourteen" and "four accents"; it is an approved Brief, so it is left as written and this
    Brief's criterion 3 is the record of the change.
15. **Backlog.** The orchestrator replaces the `progress-dashboard` entry with the two slices
    (this one `in-progress`, `progress-load-increase` `planned`) and updates its description
    to match the amended Quest Brief; Herald has not edited `docs/feature-backlog.md`.
