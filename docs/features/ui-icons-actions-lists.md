# Feature Brief: ui-icons-actions-lists

> Status: approved at Herald Checkpoint (2026-12-05).
>
> Amended 2026-12-05 at Artificer's Checkpoint, by the developer's decision (option a).
> Artificer measured up to +2,610 B gzip on one route (+9,879 B in total), over the 2 kB cap.
> The developer accepted the cost. Criterion 5 now caps growth at 3 kB per route, and its
> tree-shake check looks for icon definitions instead of class names. Open question 6 is
> marked confirmed, with the figures.

Written by Herald (Feature Brief Mode) during `/quest-forge ui-icons-actions-lists`. It is the
third and last of the three slices `ui-visual-refresh` was split into. Backlog entry:
`docs/feature-backlog.md`, **ui-icons-actions-lists**. It builds on `ui-palette-refresh` (tokens,
area accents) and `ui-icons-navigation` (`lucide-react`, `components/Icon.tsx`, `sizing.icon`).

## Title
Action and list icons: add decorative icons to the main action buttons and to the rows of the
exercise, workout and history lists. Only the look changes; behaviour stays the same.

## Context
The Quest Brief's "Look" paragraph asks for an app that feels "inviting and friendly".
`ui-icons-navigation` gave every navigation link an icon. This slice does the same for the
buttons that start, add, save, finish, delete or discard something, and for the rows of the
three area lists, so actions and areas are recognisable at a glance.

**What exists today:**
- `components/Icon.tsx` is the only `lucide-react` importer (a unit test enforces it). It takes
  a closed `IconName` union of seven role names (`home`, `back`, `workouts`, `exercises`,
  `history`, `settings`, `edit`), maps them in one `Record<IconName, LucideIcon>`, and always
  renders `aria-hidden`, `sizing.icon` (20 px) square, `flexShrink: 0`, in `currentColor`
  unless a `color` is passed.
- So far `Icon` is used only by server components (`app/page.tsx`, `ScreenNav`), so no icon
  path data ships as client JS. Every component this slice touches is a `"use client"`
  component, except `app/exercises/page.tsx` and `app/workouts/page.tsx`. From this slice on,
  the icons ship as client JS (see "Open questions / assumptions", item 6).
- `styles/controls.ts`: `buttonBase` (and so `primaryButtonStyle`, `primaryLinkButtonStyle`,
  `secondaryButtonStyle`, `dangerButtonStyle`) is `inline-flex`, `alignItems: center`,
  `justifyContent: center`, with no `gap`. `iconNavLinkStyle` is `navLinkStyle` plus
  `gap: spacing.sm`.
- `ConfirmDialog` renders a confirm button (label from `confirmLabel`: `Delete`, `Discard` or
  `Finish`) and a `Cancel` button. It has five call sites.
- `/exercises` (`ExerciseList`) and `/workouts` (`WorkoutList`) render each row as one block
  `Link` on `surface` holding two lines: the name (bold) and a summary (`hintTextStyle`).
  `/history` (`HistoryListItem`) renders each readable row as a `<p>` with a `navLinkStyle`
  link on the workout name (its accessible name comes from `aria-label`), then two muted lines.
- Tests find buttons and links by role and name, and some read `textContent`. Lucide's `svg`
  holds no text, so neither changes when an icon is added.

**Counted surfaces.** 18 call sites in 11 files get a button icon (plus `ConfirmDialog`'s new
prop), and 3 components get a list icon:

- **add** (4): `New exercise` (`app/exercises/page.tsx`); `New workout`
  (`app/workouts/page.tsx`); `New workout` in the empty state (`StartWorkoutSection`);
  `Add exercise` (`WorkoutForm`).
- **start** (2): `Start`, one per workout row (`StartWorkoutSection`); `Resume`
  (`WorkoutInProgressSection`).
- **save** (2): `Save` (`ExerciseForm`); `Save` (`WorkoutForm`).
- **finish** (2): `Finish workout` and the dialog's `Finish` (both `SessionEditorView`).
- **delete** (6): `Delete exercise`, `Delete workout` and `Delete from history`
  (`DeleteExerciseSection`, `DeleteWorkoutSection`, `DeleteHistoryEntrySection`), and the
  dialog's `Delete` in each of those three files.
- **discard** (2): `Discard workout` (`ConfirmedDiscardButton`, shown on Home, `/session` and
  the unreadable-session section) and the dialog's `Discard` (same file).

List rows: `ExerciseList` (`/exercises`), `WorkoutList` (`/workouts`), `HistoryListItem`
(`/history`, readable rows).

Modules likely touched (`docs/codemap.md`):
- `components/` (`Icon.tsx`, `ConfirmDialog.tsx`, `ConfirmedDiscardButton.tsx`,
  `Delete{Exercise,Workout,HistoryEntry}Section.tsx`, `ExerciseForm.tsx`, `WorkoutForm.tsx`,
  `StartWorkoutSection.tsx`, `WorkoutInProgressSection.tsx`, `SessionEditorView.tsx`,
  `ExerciseList.tsx`, `WorkoutList.tsx`, `HistoryListItem.tsx`);
- `styles/controls.ts`;
- `app/exercises/page.tsx` and `app/workouts/page.tsx`;
- `docs/accessibility.md`.

## Scope
1. **Six new role names in `Icon`.** This is a deliberate change to the closed `IconName`
   union, which grows from seven names to thirteen. The existing seven keep their mapping.

   | `name` | lucide icon | used by |
   |---|---|---|
   | `add` | `Plus` | `New exercise`, `New workout` (both), `Add exercise` |
   | `start` | `Play` | `Start`, `Resume` |
   | `save` | `Save` | both `Save` buttons |
   | `finish` | `Flag` | `Finish workout`, dialog `Finish` |
   | `delete` | `Trash2` | the three `Delete …` buttons, dialog `Delete` |
   | `discard` | `X` | `Discard workout`, dialog `Discard` |

   `Icon` stays decorative only; this slice adds no prop that makes an icon meaningful.
2. **Icons on action buttons.** Each button or link in the "Counted surfaces" list shows its
   role's icon before its label, with `spacing.sm` between them, in `currentColor`. So the icon
   follows the button's text colour, including `unavailableButtonStyle`'s muted colour on an
   unavailable `Add exercise`. One way to get the gap is `gap: spacing.sm` on `buttonBase`;
   the choice is Artificer's. Labels, `aria-label`s, `type`, `disabled`/`aria-disabled`,
   refs, order and handlers stay the same.
3. **Icons on dialog confirm buttons.** `ConfirmDialog` gets an optional prop
   `confirmIcon?: IconName`. When it is set, the confirm button shows that icon before its
   label; when it is omitted, the button looks as it does today. The four call sites pass
   `delete` (three times) and `discard`; `SessionEditorView` passes `finish`. `Cancel` never
   gets an icon.
4. **Icons on list rows.** Each row shows its area icon in the area accent, before the name and
   on the name's line only, with `spacing.sm` between them:
   - `/exercises` rows: `exercises` in `colors.accentExercises`;
   - `/workouts` rows: `workouts` in `colors.accentWorkouts`;
   - `/history` readable rows: `history` in `colors.accentHistory`, inside the link, before the
     workout name.

   The second and later lines of each row (summary, date, `formatHistoryListSummary`) keep their
   content, style and position. The row keeps its `href`, height, padding, surface and order.
5. **Docs.** `docs/accessibility.md` gets a `PENDING` row for this feature's Lighthouse run. The
   PR description records the bundle measurement from criterion 5.

## Out of scope
- `session-current-exercise-focus`, `session-edit-on-demand` and `session-scroll-to-next-exercise`
  own the session's set and exercise controls. So `Add set`, `Remove last set`,
  `Mark exercise done` / `not done` and the set row's `Done` get no icon here.
  `session-edit-on-demand` owns the use of `edit` (the pencil) on its edit toggles.
  `Finish workout` and `Discard workout` are in scope; they sit below the exercise sections,
  and those features don't change them.
- `home-workout-exercise-count` owns the text of Home's `Start a workout` rows. This slice adds
  only the `start` icon inside each row's `Start` button. It adds no row icon and changes no
  row text.
- `workouts-exercise-badges` owns how a `/workouts` row shows its exercises (the summary line
  today). This slice's `workouts` icon sits on the name line only and must not be styled as a
  badge. The badges feature replaces the summary line without touching the icon.
- Buttons that are not start, add, save, finish, delete or discard actions keep no icon:
  `Cancel`, `OK` (session expiry notice), `Reload` and `Later` (update banner), the blocking
  message's action, the picker's `Done`, `Move up` / `Move down` and `Remove` on a workout
  row, and the `Sets` stepper's `−` / `+`.
- The exercise picker's option rows, Home's in-progress section text, and the unreadable
  history row (`UnreadableHistoryItem`), which is an error state.
- Links that `ui-icons-navigation` left out: `SessionScreen`'s bottom `Home` link,
  `WorkoutSavedLinks` and not-found's `Home` link. So do `Go to exercises`
  (`NewWorkoutScreen`) and `Open Settings` (`PersistenceWarning`). The history list links are
  in scope (Scope item 4), because each one is the title of a history row.
- Meaningful or icon-only controls, hover or pressed styles, and animations.
- Any change to text, roles, accessible names, focus order or behaviour.
- Remapping any of the seven existing role names, new colour tokens, or changes to colour values.

## Acceptance criteria
1. **The `Icon` union.** `components/Icon.test.tsx`'s per-name checks (one `svg` with the
   lucide class, `aria-hidden="true"`, no `<title>`, no `aria-label`, not tabbable, `sizing.icon`
   wide and tall, `currentColor` stroke, no text) run for all thirteen names. The six new
   classes are `lucide-plus`, `lucide-play`, `lucide-save`, `lucide-flag`, `lucide-trash-2` and
   `lucide-x`. The existing seven name-to-class pairs are unchanged. A type test shows the six
   new names extend `IconName`, and that `"trash"` and `"plus"` (lucide names) do not.
   The import-boundary test still passes unchanged.
2. **Action buttons.** For each entry of the "Counted surfaces" list except the dialog confirm
   buttons, a component or page test renders the button or link and checks that:
   - it contains exactly one `svg`, it is the element's first child, and it has the class from
     Scope item 1 and `aria-hidden="true"`;
   - its `textContent` and accessible name are exactly what they are today (for example
     `Start, <workout name>` for `Start`, and the existing `aria-label` of `Discard workout`);
   - `Add exercise`'s icon has `stroke="currentColor"` when the workout is full and the button
     is `aria-disabled`.
3. **Dialog confirm buttons.**
   - With `confirmIcon` set, the confirm button contains exactly one `svg` as its first child,
     with that name's class. With it omitted, the confirm button contains no `svg`.
   - `Cancel` contains no `svg` in either case.
   - In the three delete flows the dialog's `Delete` button has `lucide-trash-2`; in the
     discard flow `Discard` has `lucide-x`; in the finish flow `Finish` has `lucide-flag`.
   - Each button's accessible name is unchanged, and the existing `ConfirmDialog` axe check
     still passes.
4. **List rows.**
   - Each `/exercises` and `/workouts` row link contains exactly one `svg`, with
     `lucide-dumbbell` and `stroke` `colors.accentExercises`, or `lucide-clipboard-list` and
     `colors.accentWorkouts`.
   - Each readable `/history` row link contains exactly one `lucide-history` `svg` with
     `stroke` `colors.accentHistory`, before the workout name. An unreadable row contains no
     `svg`.
   - The icon comes before the name and is in the same element as the name, not in the summary
     line. The summary line's text and style are unchanged.
   - Each row link's `textContent`, accessible name and `href` are unchanged.
5. **Offline and bundle size.**
   - `npm run build` succeeds, the precache manifest includes every route it included before,
     and the build adds no file under `public/` and loads no font or image for icons.
   - Per-route budget, measured the same way as `ui-icons-navigation` criterion 5. For each
     route, the gzipped size of its route chunk(s) under `.next/static/chunks/` is compared
     before and after this change, and each route grows by at most 3 kB (amended from 2 kB;
     see open question 6). The PR description gives the per-route table and the total growth
     of `.next/static/chunks/**/*.js`, gzipped.
   - Tree-shake check. The built client JS contains exactly the thirteen lucide icon
     definitions of the role icons in the union, and no other. The check looks for icon
     definitions, not class names, because lucide builds class names at runtime. It also
     finds no namespace import and no `lucide-react/dynamic` or `dynamicIconImports`.
6. **No behaviour or accessibility regression.**
   - `npm test` passes, including the coverage threshold. `npm run typecheck` and
     `npm run lint` pass.
   - Edits to existing test files are additions only, except `Icon.test.tsx`'s name lists,
     which grow to thirteen names as Scope item 1 states. No assertion on text, role, name,
     focus, style or data is changed or removed.
   - The existing axe checks pass. `docs/accessibility.md` has a row for this feature's
     Lighthouse run on its Vercel Preview: `PENDING` until a Preview exists, then the score.

## Edge cases
- **Narrow screens (320 CSS px) and long labels.** `Delete from history` and `Finish workout`
  are the longest labels. The icon must not shrink, must stay on the same line as the label's
  first word, and the button must keep at least `sizing.touchTarget` height. In list rows, a
  long name that wraps (`wrapTextStyle`) wraps beside the icon, not under it.
- **Large system font size.** The icon stays `sizing.icon` while the label grows. The button or
  row stays vertically centred and the icon never overlaps the text.
- **Unavailable or disabled buttons.** `Add exercise` (`aria-disabled` when full), the
  `Delete …` buttons and `Save` (`disabled` while busy or saving) keep the icon in
  `currentColor`, so it fades together with the label.
- **The same component on several screens.** `ConfirmedDiscardButton` is on Home, `/session` and
  the unreadable-session section, and `WorkoutForm` is on the new and edit screens. The icon
  comes from the component, so every screen gets it. Tests cover the component once.
- **`ConfirmDialog` with no `confirmIcon`.** A future caller that passes none gets today's
  button with no icon, not a default icon.
- **Empty and loading states.** A list that is loading, empty or failed to load renders no row
  and no list icon. Home's empty `Start a workout` state still shows `New workout` with `add`.
- **Tests that count `svg`s.** Existing `svg` assertions are scoped to a `nav` or to one link
  (`app/page.test.tsx`, `ScreenNav.test.tsx`). New icons on the same screen must not break them.
- **An installed PWA updating.** Until the new service worker activates, the old version shows
  no action or list icons. This is acceptable, and there is no code for it.

## Open questions / assumptions
1. **Confirmed by the developer. Slice boundary and decorative icons.** These were decided at
   the `ui-visual-refresh` split Checkpoint (2026-12-05) and recorded in
   `docs/features/ui-icons-navigation.md`: icons on action buttons and list items, decorative
   (`aria-hidden`), through `Icon`.
2. **Assumption (Herald): one pass, not split.** Buttons and list rows could each ship alone,
   but together they are about 21 small call-site edits, one union change and one optional
   prop, with no new module, screen or route. That fits the six-criteria limit.
3. **Assumption (Herald): which buttons count as action buttons** (Scope item 2 and "Out of
   scope"). The rule is a verb that starts, adds, saves, finishes, deletes or discards
   something. The alternative set aside was to give every text button an icon, including
   `Cancel`, `Move up` and `Remove`, which is busier and overlaps the session features.
4. **Assumption (Herald): the icon for each new role** (Scope item 1 table).
   - `add` uses `Plus`; `CirclePlus` was set aside.
   - `start` uses `Play`; `CirclePlay` was set aside.
   - `save` uses `Save` (floppy disk); `Check` was set aside, because it reads as "done".
   - `finish` uses `Flag` (finish line); `CircleCheck` and `CheckCheck` were set aside, as too
     close to the set row's `Done`.
   - `delete` uses `Trash2`; `Trash` was set aside.
   - `discard` uses `X`, so a discarded session is told apart from a deleted record; `Trash2`
     and `Ban` were set aside.
   - The developer may swap any of them; only the table and criterion 1's classes change.
5. **Assumption (Herald): colours.** Button icons use `currentColor`, like `ScreenNav`, because
   buttons are not area-specific. List-row icons use the area accent, like Home's nav; each
   accent is already tested at 4.5:1 or more on `surface` and `background`
   (`styles/tokens.test.ts`). The alternative set aside was `currentColor` on list rows too.
6. **Confirmed by the developer (2026-12-05, Artificer's Checkpoint, option a): client JS
   cost.** This is the first slice that renders `Icon` inside client components. `Icon`'s
   single `Record` references every icon, so any client chunk that imports `Icon` gets all
   thirteen icons' path data, not only those it uses. Artificer measured (gzip -9, per route,
   against a clean HEAD build):
   - `/exercises/edit`: +2,610 B; `/exercises/new`: +2,131 B; `/session`: +1,960 B;
   - the other routes: +1,822 to +1,902 B; `/settings`: 0; total: +9,879 B.

   Turbopack also split a chunk shared by the two `/exercises` form routes. Two files gzipped
   separately compress worse, which adds about 0.3-0.7 kB on those routes. The developer
   accepted the cost and raised the per-route cap to 3 kB (criterion 5), instead of
   restructuring `Icon`. Trade-off: every icon added to the map later costs about 150 B on
   every route that uses `Icon` in client code.
7. **Assumption (Herald): the history links are in scope.** `ui-icons-navigation` left "the
   history list links" for this slice or for none. Each is the title of a history row, so the
   row icon goes inside it. The unreadable row stays without an icon, because it is an error
   state and the History icon would suggest a normal entry.
8. **Assumption (Herald): no row icon on Home's `Start a workout` rows.** Those rows already
   get the `start` icon on their button. A second, row-level icon would crowd the row that
   `home-workout-exercise-count` changes next.
9. **Shared surfaces.** `ui-icons-navigation` still owns `components/Icon.tsx`, `sizing.icon`
   and the seven original names. This slice owns the six new names, their mapping and
   `ConfirmDialog`'s `confirmIcon` prop. Later features may add names but must not remap
   these six. `workouts-exercise-badges` may replace a `/workouts` row's summary line but
   keeps the name-line icon. Nothing is stored, so there is no value range or deletion
   policy.
