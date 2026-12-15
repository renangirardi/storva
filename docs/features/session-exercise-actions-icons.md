# Feature Brief: session-exercise-actions-icons

> Status: approved at Herald Checkpoint (2026-12-14).

Written by Herald (Feature Brief Mode) during `/quest-forge session-exercise-actions-icons`.
Backlog entry: `docs/feature-backlog.md`, **session-exercise-actions-icons**. It is one of four UI
adjustments the developer requested on 2026-12-14: on the in-progress session, make Add set,
Remove last set and Mark exercise done look nicer, with icons and colours, as earlier UI
features did for other buttons. It builds on
`workout-session` (the three buttons), `session-current-exercise-focus` (current and dimmed
sections), `session-scroll-to-next-exercise` (Mark exercise done scrolls), `ui-icons-navigation`
and `ui-icons-actions-lists` (`components/Icon.tsx`, leading icons on action buttons),
`ui-palette-refresh` (tokens) and `session-set-row-icons` (the `done` icon, the on/off look and
the border-longhand lesson).

## Title
Exercise action icons: on the in-progress session screen, `Add set`, `Remove last set` and
`Mark exercise done` / `Mark exercise not done` get a leading icon and colour, like the other
action buttons. Only the look changes; behaviour, names and focus stay the same.

## Context
The Quest Brief's "Look" goal asks for an app that feels "inviting and friendly", and its "Train"
goal is the screen used set by set during a workout. `ui-icons-actions-lists` gave the app's
action buttons icons but left these three to the session features (its "Out of scope"), and
`session-set-row-icons` just turned each set row's `Done` into a coloured icon toggle. The three
buttons under each exercise are now the only plain-text controls left in a session section.

**What exists today** (`components/SessionExerciseSection.tsx`, lines 64-170):
- A `flex`, `flexWrap: wrap`, `gap: spacing.sm` row under the set list holds, in order:
  `Add set`, `Remove last set`, then `Mark exercise done` (entry not done) or
  `Mark exercise not done` (entry done). All three are `type="button"`, with
  `aria-label="<label>, <exercise name>"` (for example `Add set, Bench press`) and the label as
  their only content.
- `Add set` and `Remove last set` come from the local `setButton` helper. When unavailable they
  get `aria-disabled="true"`, never `disabled`, so focus stays on them; a tap then does nothing.
  `Add set` is unavailable at 20 sets (`canAddSet`) and then points `aria-describedby` at the hint
  "An exercise can have at most 20 sets.". `Remove last set` is unavailable with one set
  (`canRemoveLastSet`) and has no hint.
- Styles: `secondaryButtonStyle` (`buttonBase`: `inline-flex`, `gap: spacing.sm`, 48 px min
  height and width; `border: 1px solid borderStrong` as a **shorthand**, transparent background,
  `colors.text`), plus `unavailableButtonStyle` (`borderColor: colors.border`,
  `color: textMuted`, `cursor: not-allowed`) when unavailable. `Mark exercise done` uses
  `secondaryButtonStyle` alone and is never unavailable.
- Latent bug: `setButton` mixes the `border` shorthand with the `borderColor` longhand. When a
  button goes unavailable and then available again (for example `Remove last set` at one set,
  then `Add set`), React clears `borderColor` and the outline loses its `borderStrong` colour.
  This is the same defect `session-set-row-icons` hit, and fixed in `iconButtonStyle` with
  longhands.
- `Mark exercise done` toggles the entry's `done` flag (`exercise-done` edit). When that makes the
  current exercise done, `session-scroll-to-next-exercise` scrolls to the next exercise and
  focuses its heading; a failed write keeps focus on the button.
- `components/Icon.tsx` maps fourteen role names; `add` (`Plus`) and `done` (`Check`) exist.
  `styles/controls.ts` has `iconButtonStyle`, `iconToggleStyle(on, fill)` and `iconToggleColor`,
  which are for icon-only buttons (no padding, no gap).
- `components/SessionExerciseSection.tsx` has a `max-lines-per-function` suppression in
  `eslint-suppressions.json`, so its function must not grow.

Tests that look these buttons up by role and name (unchanged by this feature) are in
`SessionExerciseSection.test.tsx`, `SessionEditorView.test.tsx`,
`SessionEditorView.focus.test.tsx`, and the `SessionScreen.*.test.tsx` files (`test`, `focus`,
`saving`, `scroll`, `scroll-guards`, `on-demand`, `on-demand-drafts`, `rest-on-demand`,
`rest-on-demand-drafts`).

Modules likely touched (`docs/codemap.md`):
- `components/Icon.tsx` (one new role name) and `components/Icon.test.tsx`;
- `components/SessionExerciseSection.tsx`, likely moving the action row into a new
  `components/SessionExerciseActions.tsx` so the suppressed function shrinks rather than grows;
- `styles/controls.ts` (a longhand-border text button style and its on look);
- `docs/accessibility.md`, `docs/codemap.md`.

## Scope
1. **One new role name in `Icon`.** `remove` maps to lucide `Minus` and is appended to
   `IconName`, which grows from fourteen to fifteen names. The fourteen existing pairs are
   unchanged.
2. **A leading icon on each button**, before the label, spaced by `buttonBase`'s `spacing.sm`:

   | Button | Icon | Colour, available | Colour, unavailable |
   |---|---|---|---|
   | `Add set` | `add` (`Plus`) | `accentWorkouts` | `currentColor` (`textMuted`) |
   | `Remove last set` | `remove` (`Minus`) | `accentWorkouts` | `currentColor` (`textMuted`) |
   | `Mark exercise done` | `done` (`Check`) | `success` | never unavailable |
   | `Mark exercise not done` | `done` (`Check`) | `background` (on fill) | never unavailable |

   Colour names are `colors.*` tokens.

   The icon is decorative (`aria-hidden`, from `Icon`). Labels stay visible and unchanged.
3. **Mark exercise done shows the exercise's state by fill**, the same language as a set's
   `Done` (`session-set-row-icons`): outlined while the exercise is not done; a `colors.success`
   fill and border with label and icon in `colors.background` once it is done (so the button
   then reads `Mark exercise not done`). `Add set` and `Remove last set` stay outlined.
4. **Border longhands for all three buttons.** Their inline style sets the outline with
   `borderWidth`, `borderStyle` and `borderColor`, never the `border` shorthand, so moving
   between available, unavailable, off and on never leaves a stale or missing border colour.
   `secondaryButtonStyle` itself is not changed (`styles/controls.test.ts` line 24 asserts its
   shorthand, and six other components use it).
5. **Docs.** `docs/accessibility.md`: the new colour pairs under "Token contrast notes", and a
   `PENDING` manual spot-check row for this feature. `docs/codemap.md`: the feature's files.

## Out of scope
- `session-progress-bar`, `workout-form-item-actions-icons` and `home-title-refresh`: separate
  backlog entries.
- The set row's `Done` and pencils, and the rest pencil (`session-set-row-icons`).
- `Finish workout` and `Discard workout` (`ui-icons-actions-lists`).
- Making any of the three buttons icon-only, or changing their order, labels, accessible names,
  `aria-disabled` / `aria-describedby`, focus, scroll or edits.
- The same shorthand/longhand border defect in other components (`SetsStepper`,
  `WorkoutItemRow`, `WorkoutForm`'s `Add exercise`, `ExercisePicker`): logged in
  `process-gaps/`; `workout-form-item-actions-icons` may fix `WorkoutItemRow` on its own.
- New colour tokens or changed token values; hover, pressed or animated styles.

## Acceptance criteria
1. **`Icon` gains `remove`.** `Icon.test.tsx`'s per-name checks run for fifteen names; `remove`
   renders one `svg.lucide-minus`, `aria-hidden="true"`, with no text. The fourteen existing
   name-to-class pairs are unchanged. A type test shows `"remove"` extends `IconName` and
   `"minus"` does not. The import-boundary test passes unchanged.
2. **Icons and names.** On `/session` with Push day (Bench press with three sets, Running with
   two), for Bench press and for Running, in both the current and a dimmed section:
   - each of `Add set, <exercise>`, `Remove last set, <exercise>` and
     `Mark exercise done, <exercise>` contains exactly one `svg`, as its first child, with
     `aria-hidden="true"` and the class from Scope 2 (`lucide-plus`, `lucide-minus`,
     `lucide-check`); after `Mark exercise done` succeeds, `Mark exercise not done, <exercise>`
     contains exactly one `svg.lucide-check` as its first child;
   - each button's accessible name and `textContent` are exactly today's (`Add set`,
     `Remove last set`, `Mark exercise done` / `Mark exercise not done`), and their DOM order in
     the row is unchanged.
3. **Add set and Remove last set colours.**
   - Available: inline `backgroundColor` `transparent`, `borderStyle` `solid`, `borderColor`
     `toRgb(colors.borderStrong)`, `color` `toRgb(colors.text)`, and the icon's `stroke` is
     `colors.accentWorkouts`.
   - Unavailable (`Add set` at 20 sets, `Remove last set` at one set): `aria-disabled="true"` as
     today, `borderColor` `toRgb(colors.border)`, `color` `toRgb(colors.textMuted)`, and the
     icon's `stroke` is `currentColor`. `Add set` still points `aria-describedby` at the hint.
   - Round trip: starting with two sets, `Remove last set` (now unavailable) then `Add set`
     leaves `Remove last set` with the same `style.cssText` it had at first render, including
     `borderColor` `toRgb(colors.borderStrong)`. The same holds for `Add set` going from 20 sets
     to 19 (rendered with 20, then re-rendered with 19).
4. **Mark exercise done look.**
   - Entry not done: inline `backgroundColor` `transparent`, `borderColor`
     `toRgb(colors.borderStrong)`, `color` `toRgb(colors.text)`, icon `stroke` `colors.success`.
   - Entry done: `backgroundColor` and `borderColor` `toRgb(colors.success)`, `color`
     `toRgb(colors.background)`, icon `stroke` `colors.background`.
   - Pressing it twice (done, then not done) restores the first render's `style.cssText`.
   - It gets no `aria-pressed`; its state is still carried by its label, as today.
5. **Accessibility.**
   - All three buttons keep at least `sizing.touchTarget` (48 px) min height and min width, and
     carry no `disabled`, `inert` or `tabindex`.
   - A test checks, on the tokens, at least 3:1 for each non-text pair on `surface` and
     `background`: the `borderStrong` outline, the `accentWorkouts` icon, the `success` icon and
     the `success` fill; at least 3:1 for the `background` icon on the `success` fill; and at
     least 4.5:1 for the `background` label on the `success` fill and the `text` label on
     `surface` and `background`.
   - `SessionExerciseSection` passes axe both done with 20 sets (the existing test) and not done
     with one set (new).
   - `SessionEditorView.focus.test.tsx` criterion 8 tests (lines 218-246, 248-265, 267-284)
     pass unchanged: dimmed and current buttons in the same state have equal `style.cssText`,
     and only `svg` elements carry `aria-hidden`.
   - `docs/accessibility.md` gets a `PENDING` manual row: the three buttons with a screen reader
     (names announced without any icon text), the focus ring visible on the `success` fill, and
     the row at 320 px and at 200% text size.
6. **No regression; size and hygiene.**
   - `npm test` (with the coverage threshold), `npm run typecheck` and `npm run lint` pass, with
     no new entry or higher count in `eslint-suppressions.json`. Over-limit files listed there
     must not grow: `SessionExerciseSection.tsx`'s component function, and the test files
     `SessionScreen.test.tsx` and `SessionScreen.saving.test.tsx`. New tests go in files under
     their limits.
   - Every existing session test passes with no changed assertion, except these in
     `components/Icon.test.tsx`, which the new name requires:
     - lines 13-28: `ICON_CLASSES` gains `["remove", "lucide-minus"]` after line 27 (an
       addition; no existing pair changes);
     - lines 167-169: "fourteen" becomes fifteen; `toHaveLength(14)` and `.size).toBe(14)`
       become 15;
     - lines 185 and 190: the distinct-icon test's title and `.size).toBe(14)` become fifteen
       and 15.
   - `SessionExerciseSection.test.tsx` line 59 (`textContent` `Mark exercise not done`) and the
     `NAMES` list in `SessionScreen.scroll.test.tsx` (lines 36-55) stay as they are.
   - `npm run build` succeeds; each route's gzipped chunks grow by at most 0.5 kB, measured as in
     `ui-icons-actions-lists` criterion 5, and the built client JS holds exactly the fifteen
     lucide icon definitions of `IconName`. The PR description gives the per-route table.

## Edge cases
- **Unavailable under the finger.** Tapping `Remove last set` at two sets makes it unavailable
  while focused: focus stays, the icon turns `currentColor` (muted) with the label, and the
  outline turns `colors.border`. Adding a set restores the full look (criterion 3).
- **20 sets.** `Add set` is muted, with its hint; `Remove last set` keeps the accent icon.
- **Exercise done by its last set's `Done`.** The button switches to the filled
  `Mark exercise not done` without being pressed; focus and scroll follow
  `session-scroll-to-next-exercise` as today.
- **Done with sets still undone** (`Mark exercise done` pressed early): filled look, as the entry's
  `done` flag decides (`session-current-exercise-focus` assumption 2).
- **Failed write.** The look follows the stored record, so a failed `Mark exercise done` keeps the
  outlined look and focus on the button.
- **Dimmed sections.** Inherited text turns `textMuted`, but the buttons keep their own colours,
  so a past, done exercise shows a green filled button, as its set `Done` toggles already do.
- **Narrow screen (320 px) or large text.** Each button is 28 px wider (icon plus gap). The row
  wraps between buttons; an icon never shrinks below `sizing.icon` and stays on the label's
  first line.
- **Forced-colours mode.** The fill may be replaced by system colours; the label text still says
  `done` or `not done`, so no state is lost. Manual check only.
- **Double tap on Mark exercise done.** Two edits, as today; the look ends where the record ends.
- **An installed PWA updating.** The old version shows plain buttons until the new service
  worker activates. Acceptable; no code for it.

## Open questions / assumptions
No Guild covers these product calls; Herald drafted each with a default to confirm or override.
1. **Labels stay visible** (icon plus text), like every action button from
   `ui-icons-actions-lists`. Set aside: icon-only buttons like the set row's `Done`, because
   "Remove last set" and "Mark exercise done" have no glyph clear enough on its own.
2. **Icons.** `Add set` reuses `add` (`Plus`); `Remove last set` gets the new `remove` (`Minus`),
   pairing with the plus; both `Mark exercise` states reuse `done` (`Check`), with the fill as the
   state cue. Set aside: `Trash2` for remove (reads as deleting a record), `Undo2` for
   `Mark exercise not done` and `CheckCheck` / `CircleCheck` for exercise done (each a second
   new icon, about 150 B gzip on every route).
3. **Colours.** `Add set` / `Remove last set` icons in `accentWorkouts` (the session belongs to
   the Workouts area and matches the current section's outline; about 10.5:1 on `background`,
   9.1:1 on `surface`). Set aside: `success` for Add set (green already means "done" on this
   screen), `danger` for Remove (about 2.1:1 on `background`, under 3:1), and plain
   `currentColor` (no colour, which the request asks for).
4. **Mark exercise done is a fill toggle**, outlined with a green check while not done, `success`
   filled once done, like a set's `Done`. Set aside: a `success` fill while not done as a call to
   action (it would invert the screen's "green fill means done" cue), and `primary` (about 2.9:1
   on `surface`, and it would compete with `Finish workout`). Text on the fill uses
   `colors.background` (about 5.3:1); `colors.text` on `success` is about 3.0:1, under 4.5:1.
5. **Fixing the border bug for these three only** (Scope 4). Changing `secondaryButtonStyle` to
   longhands would fix every caller but change an approved assertion
   (`styles/controls.test.ts` line 24) and six untouched components; logged in `process-gaps/`.
6. **One pass, not split.** One new icon name, one style helper, one extracted row component
   and their tests; no data, route or behaviour change.
7. **Shared surfaces.** This feature owns the `remove` icon name and the longhand text-button
   style and its on look in `styles/controls.ts`. `workout-form-item-actions-icons` may reuse
   both as they are but must not remap `remove`; if its `Remove` needs another glyph it adds its
   own name. `session-set-row-icons` keeps `done`, `iconButtonStyle` and `iconToggleStyle`.
   Nothing is stored, so there is no value range or deletion policy.
