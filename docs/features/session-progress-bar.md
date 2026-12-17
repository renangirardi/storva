# Feature Brief: session-progress-bar

> Status: approved at Herald Checkpoint (2026-12-15); open questions 1-9: Brief defaults.

Written by Herald (Feature Brief Mode) during `/quest-forge session-progress-bar`.
Backlog entry: `docs/feature-backlog.md`, **session-progress-bar**. It is one of the six
experience features requested on 2026-12-14. It builds on `workout-session` (the session screen
and its set model), `session-current-exercise-focus`, `session-scroll-to-next-exercise` (scrolls
that this bar must not cover), `session-set-row-icons` (the set `Done` toggle) and
`ui-palette-refresh` (tokens).

## Title
Session progress bar: on the in-progress session screen, a thin bar stays at the top of the
screen while the user scrolls and fills with colour as sets are marked done, across the whole
workout.

## Context
The Quest Brief's "Train" goal is the screen used set by set during a workout, and its "Look" goal
asks for an app that feels inviting and friendly. The developer's words, translated: "show the
user a simple progress bar fixed at the top of the screen, always visible on the in-progress
workout screen, that fills up as sets are marked as done." Today progress exists only per
exercise (`<d> of <n> sets done` under each heading), so the whole workout's progress is never
visible at a glance.

**What exists today:**
- `SessionScreen` renders `SessionEditorView` only while a readable session is in progress;
  loading, `No workout in progress.`, the unreadable-session section and the saved summary
  (`WorkoutSavedSummary`) replace it.
- `SessionEditorView` renders, in order: the workout name heading (`areaTitleStyle` with
  `accentWorkouts`), the screen-level save-failed alert, `SessionExerciseList`, then
  `Finish workout` / `Discard workout`.
- A session holds 1 to 30 entries (`SESSION_MAX_EXERCISES`), each with 1 to 20 sets
  (`SESSION_MIN_SETS`, `SESSION_MAX_SETS`), each set with its own stored `done` flag. Entries are
  snapshots: an exercise deleted or changed elsewhere still shows its entry until finish.
- `Mark exercise done` sets the entry's `done` without touching its sets (`workout-session`
  scope item 5). `Add set` appends an undone set; `Remove last set` removes the last set, done or
  not.
- `useScrollToNextExercise` calls `scrollIntoView({ block: "start" })` on the next exercise's
  `section`, or `block: "nearest"` on `Finish workout`. `revealAndFocus` focuses set fields.
- `UpdateBanner` is `position: sticky` at the bottom; nothing is sticky at the top today. No
  ancestor of the session view sets `overflow`, so `position: sticky` works against the page.
- Tokens (`styles/tokens.ts`): `background` #1c1917, `surface` #292524, `borderStrong` #78716c
  (about 3.6:1 on `background`), `accentWorkouts` #fbbf24 (about 9:1 on `surface`, 10:1 on
  `background`), `spacing.sm` 8, `spacing.lg` 24, `spacing.xl` 32, `radius.pill`.

**Modules this likely touches** (`docs/codemap.md`): a new pure function in `lib/domain/`
(suggested `lib/domain/sessionSetProgress.ts`), a new `components/SessionProgressBar.tsx`,
`components/SessionEditorView.tsx`, possibly `styles/controls.ts`, `docs/accessibility.md` and
`docs/codemap.md`.

## Scope
1. **What is counted.** A pure function in `lib/domain/` (suggested name `sessionSetProgress`)
   takes the session's entries and returns `{ done, total }`: `total` is the number of sets
   across every entry, `done` the number of those sets whose stored `done` is `true`. Only set
   flags count; an entry's own `done` flag (from `Mark exercise done`) does not. Typed drafts
   never count; only the stored record does.
2. **The bar.** A new `SessionProgressBar` component, rendered by `SessionEditorView` as its first
   child, before the workout name heading:
   - an element with `role="progressbar"`, accessible name `Workout progress`
     (`aria-label`), `aria-valuemin="0"`, `aria-valuemax` = `total`, `aria-valuenow` = `done`
     and `aria-valuetext` = `<done> of <total> sets done` (`1 of 1 sets done` is not special-
     cased, matching the per-exercise line);
   - a track: `surface` fill, `1px solid borderStrong` outline, `radius.pill` corners, height
     `spacing.sm`, full content width;
   - a fill inside the track: `accentWorkouts`, `radius.pill`, width `done / total` of the track
     as a percentage (no rounding of the width itself), `0%` when nothing is done, `100%` when
     every set is done.
   - No visible text, no icon, no animation or transition: the width changes instantly.
3. **Always visible.** The bar sits in a band that is `position: sticky`, `top: 0`, with
   `background` behind it (so content scrolling underneath does not show through) and
   `spacing.sm` padding above and below the track. The band's height is therefore fixed at
   `spacing.lg` (24 px) and does not grow with the font size. It stays at the top of the viewport
   for as long as the session view is on screen, from the top of the page to `Discard workout`.
4. **Nothing hides under the band.** While the session view is shown, the page's root element
   (`document.documentElement`) has `scroll-padding-top` of `spacing.xl` (32 px: the band plus
   `spacing.sm` breathing room), so `scrollIntoView` targets, keyboard focus and
   `revealAndFocus` land below the band. It is removed when the session view unmounts (finish,
   discard, session ended elsewhere, leaving `/session`).
5. **Live with the record.** The bar re-renders from the same `session.exercises` the sections
   use, so every stored change updates it in the same render as the per-exercise line: a set's
   `Done` toggled on or off, `Add set`, `Remove last set`, and a change that arrives from another
   tab.
6. **Documentation.** `docs/accessibility.md` gets a `PENDING` manual spot-check row for the bar
   (screen reader name and value, sticky band at 320 px, focus not covered by the band);
   `docs/codemap.md` lists the new files under a `session-progress-bar` entry.

## Out of scope
- Any visible counter or percentage text next to the bar (Open question 3).
- Counting by exercise instead of by set, or counting an entry marked done with
  `Mark exercise done` as fully done (Open question 1).
- A colour change, celebration, sound or vibration at 100%, and finishing automatically.
- Showing the bar anywhere but `/session` with a workout in progress: not on Home's
  workout-in-progress section, the saved summary, history, loading, `No workout in progress.` or
  the unreadable-session section.
- Live-region announcements of progress changes (Open question 4).
- Animated fill, transitions, or any reduced-motion handling (none is needed with no motion).
- Changing the per-exercise `<d> of <n> sets done` line, the `Current` / `Done` markers, scroll
  targets, focus moves, or any write to the database. The record schema is unchanged.
- New colour or size tokens, or changed token values.
- Other backlog entries from 2026-12-14 (each is its own feature).

## Acceptance criteria
Fixture as in earlier session briefs: Push day, Bench press with three load sets, Running with
two duration sets (five sets in total), started from Home, `SessionScreen` against a real
database.

1. **Counting function.** `sessionSetProgress` returns `{ done: 0, total: 5 }` for the fresh Push
   day entries, `{ done: 2, total: 5 }` with Bench press sets 1 and 3 done, and
   `{ done: 5, total: 5 }` with every set done. An entry with `done: true` and no done sets adds
   `0` to `done` and its set count to `total`. For 30 entries of 20 done sets each it returns
   `{ done: 600, total: 600 }`. It does not mutate its input. *(unit test)*
2. **Rendered on start.** On `/session` right after starting Push day,
   `getByRole("progressbar", { name: "Workout progress" })` exists exactly once, with
   `aria-valuemin="0"`, `aria-valuemax="5"`, `aria-valuenow="0"`,
   `aria-valuetext="0 of 5 sets done"`, and its fill has width `0%`. *(test)*
3. **Fills with each set.** Toggling `Done, set 1 of Bench press` on makes the bar
   `aria-valuenow="1"`, `1 of 5 sets done`, fill width `20%`; toggling it off returns to `0` and
   `0%`. Marking all five sets done gives `5`, `5 of 5 sets done`, `100%`. *(test)*
4. **Mark exercise done does not fill it.** Pressing `Mark exercise done, Bench press` with no set
   done leaves the bar at `0 of 5 sets done`; the entry shows its `Done` marker as today.
   *(test)*
5. **Sets added and removed.** With Bench press sets 1 to 3 done (`3 of 5`), `Add set, Bench
   press` gives `aria-valuemax="6"`, `3 of 6 sets done`, fill width `50%`;
   `Remove last set, Bench press` then gives `3 of 5`, `60%`; removing it again (a done set)
   gives `2 of 4 sets done`, `50%`. *(test)*
6. **Failed write.** When the write for a `Done` toggle fails (the screen-level save-failed alert
   shows), the bar keeps its previous value. *(test)*
7. **Another tab.** A set marked done in the database by another editor (as the existing
   cross-tab tests do) updates the bar to `1 of 5 sets done` without any action on this screen.
   *(test)*
8. **Only with a session in progress.** No `progressbar` is in the document while loading, on
   `No workout in progress.`, on the unreadable-session section, or on the saved summary after
   `Finish workout` is confirmed; after `Discard workout` is confirmed it is gone. *(test)*
9. **Position in the view.** The band is the first child of the session view, before the workout
   name heading; its style is `position: sticky`, `top: 0px`, background `colors.background`,
   padding `spacing.sm` top and bottom. *(test)*
10. **Look.** The track has background `colors.surface`, a `1px solid` `colors.borderStrong`
    border, `radius.pill` corners and height `spacing.sm`; the fill has background
    `colors.accentWorkouts` and `radius.pill` corners. The fill has no `transition`. The bar
    contains no text node and no `svg`. *(test)*
11. **Scroll padding.** While the session view is mounted, `document.documentElement.style`
    has `scrollPaddingTop` `32px` (`spacing.xl`); after it unmounts (finish, discard, or the
    `No workout in progress.` state) the value is empty again. *(test)*
12. **No regressions.** Every existing session test passes unchanged, including the scroll tests
    of `session-scroll-to-next-exercise` (same targets, same `block` options, same focus). No
    earlier feature's behaviour changes, so no existing test is edited. *(test)*
13. **Contrast.** `styles/tokens.test.ts` (or the new component's test) asserts
    `accentWorkouts` on `surface` at 3:1 or more and `borderStrong` on `background` at 3:1 or
    more (WCAG 1.4.11). *(test)*
14. **Tokens only.** Every colour, length and radius in the bar comes from `styles/tokens.ts`; no
    new token is added and no value changes. *(review)*
15. **Docs.** `docs/accessibility.md` has the `PENDING` row from Scope 6; `docs/codemap.md`
    lists the new files. *(review)*
16. **Manual check (recorded as `PENDING`, not blocking).** At 320 CSS px on a phone: the band
    stays at the top while scrolling through all exercises; after the last `Done` of Bench press
    the Running heading lands below the band, not under it; tabbing through the set rows never
    leaves the focused control under the band; a screen reader reads "Workout progress, 2 of 5
    sets done" (or the platform's equivalent). *(manual)*

## Edge cases
- **Smallest session**: one entry with one set: `0 of 1`, then `1 of 1` at 100%. `total` is
  never 0 (schema minimum), so there is no division by zero; the function still returns
  `{ done: 0, total: 0 }` for an empty array, and the bar then shows an empty track rather than
  `NaN%`.
- **Largest session**: 30 entries of 20 sets, 600 in total. One done set is about 0.17% of the
  width (about half a pixel at 320 px), so the first set may not be visible as fill. Accepted;
  the value text is still exact.
- **Exercise snapshot whose exercise was deleted or changed kind elsewhere**: its sets still
  count, as they still show on screen; skipping happens only at finish, which this feature does
  not touch.
- **Entry done by `Mark exercise done` with undone sets**: the bar stays below 100%; the user
  can still finish (`Finish workout` already warns about undone sets).
- **Every set done**: 100% fill, nothing else happens; unchecking one set drops it again.
- **Adding a set at 100%** makes the entry not done (existing rule) and the bar drops below 100%.
- **Removing the only undone set** makes the bar 100% and the entry done (existing rule).
- **Typed but unsaved values** do not move the bar; only `Done` toggles and set count changes
  do.
- **Large system font / 200% zoom**: the band has no text, so its 24 px height does not grow;
  `scroll-padding-top` stays correct.
- **Update banner**: sticky at the bottom; no overlap with the top band.
- **Finish and Discard dialogs**: modal `<dialog>` over everything, including the band.
- **Dimmed (non-current) sections**: the band is outside every section, so dimming never fades
  it.
- **Screen-level save-failed alert**: renders after the band and scrolls normally under it.
- **Session ended in another tab** while this one is open: the view unmounts as today, the band
  disappears and `scroll-padding-top` is cleared.

## Open questions / assumptions
No Guild covers these product calls; Herald drafted each with a default to confirm or override.
1. **Counts sets, not exercises, and ignores `Mark exercise done`.** The developer said "fills up
   as sets are marked as done". An exercise marked done early with undone sets does not push the
   bar forward. Set aside: counting such an entry as all its sets done (bar would then disagree
   with the per-exercise `<d> of <n> sets done` line), or one step per exercise.
2. **Sticky band at the top of the session view, not `position: fixed` and not inside
   `AppShell`.** Sticky keeps it in the page flow (no overlap at load, no layout jump) and
   scoped to `/session`. "Always visible" is read as "visible while scrolling the session".
3. **No visible text.** "Simple" is read as bar only; the numbers stay in each exercise's line
   and in the bar's accessible value. Set aside: a small `2 / 5` or `40%` label beside the bar
   (would make the band grow with font size).
4. **No live announcement.** Screen readers hear the value when they reach the bar; each `Done`
   toggle already announces its own state. Set aside: a polite live region on every change
   (noisy, once per set).
5. **Colour `accentWorkouts`** (the session is a Workouts screen), on a `surface` track with a
   `borderStrong` outline so the empty track is visible at 3:1. Set aside: `primary` (under 3:1 on
   `surface`), `success` (reserved for done states), or switching to `success` at 100%.
6. **Size**: an 8 px bar in a 24 px band. Thin enough to keep phone screen space, thick enough to
   read at a glance.
7. **No transition.** The fill jumps to its new width, so there is no reduced-motion case.
   Set aside: a short width transition turned off under `prefers-reduced-motion`.
8. **`role="progressbar"` on a `div`, not a native `<progress>`**, because `<progress>` cannot be
   styled with inline styles consistently across browsers (its bar is a pseudo-element).
9. **`scroll-padding-top` on the root element**, set and cleared by the session view, so every
   kind of scroll and focus clears the band (WCAG 2.4.11, Focus Not Obscured). Set aside:
   `scroll-margin-top` on each scroll target only, which would not cover keyboard focus.
