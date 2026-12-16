# Feature Brief: workout-form-item-actions-icons

> Status: approved at Herald Checkpoint (2026-12-15).

Written by Herald (Feature Brief Mode) during `/quest-forge workout-form-item-actions-icons`.
Backlog entry: `docs/feature-backlog.md`, **workout-form-item-actions-icons**. On 2026-12-14 the
developer asked for the same treatment the session action buttons got: in the workout form,
make each exercise's Move up, Move down and Remove look nicer, with icons. Revised on 2026-12-15
with the developer's Herald Checkpoint answers (icon-only buttons; no style rename).
It builds on `workout-management` (the form and its rows), `ui-icons-actions-lists`
(`components/Icon.tsx`; it left these three buttons without an icon), `ui-palette-refresh`
(tokens, `accentWorkouts`), `session-edit-sets-on-demand` (`iconButtonStyle`, the 48 px
icon-only square) and `session-exercise-actions-icons` (the session action buttons' look).

## Title
Workout form item action icons: in New workout and Edit workout, each exercise's `Move up`,
`Move down` and `Remove` become 48 px icon-only square buttons on one line. Accessible names,
behaviour and focus stay the same.

## Context
The Quest Brief's "Look" goal asks for an app that feels inviting and friendly.
`session-exercise-actions-icons` just gave the session's per-exercise buttons an
`accentWorkouts` icon. The workout form's per-item buttons are now the main plain-text action
buttons left; `ui-icons-actions-lists` excluded them on purpose, and `WorkoutForm.test.tsx`
lines 1212-1224 assert they have no icon.

**What exists today** (`components/WorkoutItemRow.tsx`, used by `components/WorkoutForm.tsx`
lines 292-306 on both `/workouts/new` and `/workouts/edit`):
- The row is an `li` on `surface` with `padding: spacing.sm`. Under the name and summary, the
  `Sets` stepper (`−`, a 72 px field, `+`; 184 px wide) has its own line. Below it a `flex`,
  `flexWrap: wrap`, `gap: spacing.sm` row holds, in order, `Move up`, `Move down`, `Remove`
  (lines 109-127). All are `type="button"`.
- `Move up` / `Move down` come from the local `moveButton` helper (lines 53-82): visible text
  `Move up` / `Move down`, `aria-label="Move <up|down>, <exercise name>"`. `Move up` is
  unavailable on the first item and `Move down` on the last (`aria-disabled="true"`, never
  `disabled`, so focus stays; a tap then does nothing).
- `Remove` has visible text `Remove` plus a visually hidden ` <exercise name>`, so its name is
  `Remove <exercise name>` (no comma). It is never unavailable. A missing exercise's name is
  `Missing exercise`.
- Styles: `secondaryButtonStyle` (the `border` **shorthand**) plus `unavailableButtonStyle`
  (`borderColor` longhand) when unavailable: the defect in
  `process-gaps/2026-12-14-border-shorthand-with-unavailable-style.md` (after a move button goes
  unavailable and back, React clears `borderColor` and the outline loses `borderStrong`).
- Focus (`WorkoutForm.tsx`): after a move, focus goes to the same button on the moved item
  (`pendingFocusRef`, line 157), even when that button has just become unavailable; a
  `role="status"` region (line 339) announces the move. After `Remove`, focus goes to a
  neighbouring item's `Remove`, or to `Add exercise` when the list is empty (lines 167-178).
- `components/Icon.tsx` maps sixteen role names; `delete` (`Trash2`) and `remove` (`Minus`)
  exist, no arrow-up or arrow-down role does. `styles/controls.ts` has `iconButtonStyle`
  (lines 301-321: 48 px min width and height, `padding: 0`, `flexShrink: 0`, border longhands)
  and `sessionActionStyle` (lines 116-145: a text button, `paddingInline: spacing.md`, so a
  20 px icon alone makes it 52 px wide, not a 48 px square).
- `eslint-suppressions.json` lists `components/WorkoutItemRow.tsx` (`max-lines-per-function`),
  `components/WorkoutForm.tsx` (`max-lines`, `max-lines-per-function`) and
  `components/WorkoutForm.test.tsx` (`max-lines`).

**Existing tests that query these buttons** (by name unless noted):
- `components/WorkoutItemRow.test.tsx`: 50-51 (`textContent` `Move up`), 57-60 (`textContent`
  `Move down`), 64-65, 69, 77-78, 87, 99, and the axe check at 103-107.
- `components/WorkoutForm.test.tsx`: 221, 225, 235-237, 248, 262, 286, 306, 308, 319, 321, 331,
  455, 512, 568, 585, 621, 742-749, 759-761, 773-777, 789, 801, 812-813, 845, 861, 888-920
  (visible text and name), 934, 1130, 1147, 1212-1224 (no icon).
- `components/NewWorkoutScreen.test.tsx`: 139, 160. `components/EditWorkoutScreen.test.tsx`:
  202, 234, 254.

Modules likely touched (`docs/codemap.md`): `components/Icon.tsx` and its test;
`components/WorkoutItemRow.tsx` (the three buttons may move into a new
`components/WorkoutItemActions.tsx`) and its test; `components/WorkoutForm.test.tsx`;
`docs/accessibility.md`, `docs/codemap.md`. `components/WorkoutForm.tsx` should not change.

## Scope
1. **Two new role names in `Icon`.** `moveUp` maps to lucide `ArrowUp` and `moveDown` to
   lucide `ArrowDown`, appended to `IconName` (sixteen to eighteen names). The sixteen existing
   pairs are unchanged; `remove` keeps `Minus`.
2. **Icon-only buttons.** Each button's only child is its `Icon` (decorative, `aria-hidden`
   from `Icon`); no visible text and no visually hidden span:

   | Button | Icon | Colour, available | Colour, unavailable |
   |---|---|---|---|
   | `Move up` | `moveUp` (`ArrowUp`) | `accentWorkouts` | `currentColor` (`textMuted`) |
   | `Move down` | `moveDown` (`ArrowDown`) | `accentWorkouts` | `currentColor` (`textMuted`) |
   | `Remove` | `delete` (`Trash2`), reused | `accentWorkouts` | never unavailable |

3. **Accessible names unchanged, now all from `aria-label`** (`<name>` is the exercise's
   current name, or `Missing exercise`):
   - `Move up, <name>`, e.g. `Move up, Bench press`;
   - `Move down, <name>`, e.g. `Move down, Bench press`;
   - `Remove <name>` (no comma, as today), e.g. `Remove Bench press`.
   No `title`, no `aria-describedby`; the unavailable state stays `aria-disabled="true"`.
4. **Style: `iconButtonStyle`, longhands only.** All three use `iconButtonStyle` unchanged,
   plus `unavailableButtonStyle` on top when `aria-disabled`. Both set borders only with
   `borderWidth`, `borderStyle`, `borderColor`, and every key `unavailableButtonStyle` sets is
   also set by `iconButtonStyle`, so a round trip leaves no stale or cleared value. This fixes
   the process-gap defect for these three buttons only.
5. **Layout.** The actions row keeps its line below the `Sets` stepper (184 px + 160 px would
   not fit one 320 px line) and its DOM order. Gap `spacing.sm` (8 px) between targets.
   `Remove` sits at the row's end (`marginInlineStart: "auto"`), apart from the two moves
   (assumption 7). At a 320 px viewport the row has about 272 px (body and `li` padding); the
   three squares need 160 px, so they stay on one line.
6. **Same on both screens**, including rows for a missing exercise.
7. **Docs.** `docs/accessibility.md`: the colour pairs under "Token contrast notes" and a
   `PENDING` manual row (criterion 5). `docs/codemap.md`: this feature's files.

## Out of scope
- Changing the buttons' order, accessible names, `aria-disabled`, focus behaviour, the status
  announcement, or what a move or remove does. A confirmation or undo for `Remove`;
  drag-and-drop.
- A `title` tooltip or any visible text label (assumption 6).
- The `Sets` stepper's `−` / `+` (no icon) and `Add exercise` / `Save` (icons already).
- The border shorthand defect elsewhere: `SetsStepper`, `Add exercise`, `ExercisePicker` and
  `secondaryButtonStyle` stay with `secondary-button-border-longhands`.
- Any change to `iconButtonStyle`, `unavailableButtonStyle` or `sessionActionStyle` (no
  rename); remapping an existing `Icon` name; new or changed tokens; hover or animated styles.

## Acceptance criteria
1. **`Icon` gains `moveUp` and `moveDown`.** `Icon.test.tsx`'s per-name checks run for eighteen
   names; `moveUp` renders one `svg.lucide-arrow-up` and `moveDown` one `svg.lucide-arrow-down`,
   each `aria-hidden="true"`, with no text. The sixteen existing pairs are unchanged. A type
   test shows `"moveUp"` and `"moveDown"` extend `IconName` and `"arrow-up"` and `"arrow-down"`
   do not. The import-boundary test passes unchanged.
2. **Icons, names, no visible text.** In `WorkoutForm` with three items (Bench press, a missing
   exercise, Squat), for every item:
   - `Move up, <name>` contains exactly one child, an `svg.lucide-arrow-up` with
     `aria-hidden="true"`; `Move down, <name>` the same with `lucide-arrow-down`;
     `Remove <name>` the same with `lucide-trash-2`;
   - each button's `textContent` is `""`, its `aria-label` equals the name in Scope 3, it has
     no `title` and no `aria-describedby`, and the DOM order is `Move up`, `Move down`, `Remove`;
   - renaming the exercise updates all three names (`Move up, Incline press`,
     `Move down, Incline press`, `Remove Incline press`);
   - `NewWorkoutScreen` and `EditWorkoutScreen` each have one test showing an item's three
     buttons carry these icons.
3. **Colours, style, unavailable look.**
   - Available: inline `minWidth` and `minHeight` `48px`, `padding` `0px`, `flexShrink` `0`,
     `backgroundColor` `transparent`, `borderStyle` `solid`, `borderColor`
     `toRgb(colors.borderStrong)`, icon `stroke` `colors.accentWorkouts`; no `border` shorthand.
   - Unavailable (`Move up` on the first item, `Move down` on the last, both on a single item):
     `aria-disabled="true"`, `borderColor` `toRgb(colors.border)`, `color`
     `toRgb(colors.textMuted)`, icon `stroke` `currentColor`; still 48 px.
   - Round trip: with items A, B, C, `Move up, B` then `Move up, A` leaves B's `Move up` with
     the same `borderStyle`, `borderWidth`, `borderColor`, `color` and icon `stroke` it had at
     first render, compared property by property (not `cssText`, which jsdom rewrites); the
     same for B's `Move down` after `Move down, B` then `Move up, B`.
   - Layout: the actions row has `gap` `8px`; `Remove` has `marginInlineStart` `auto`.
4. **Focus unchanged.** The existing focus tests (`WorkoutForm.test.tsx` 221-225, 306-321,
   512, 621, 742-749, 753-761, 773-777) pass unchanged: after a move, focus stays on the
   pressed button of the moved item even when it becomes unavailable at the first or last
   position, and a further tap does nothing; after a remove it moves to a neighbour's `Remove`
   or `Add exercise`. The icon is never focusable; no button gets `disabled`, `inert` or
   `tabindex`.
5. **Accessibility.**
   - Contrast, in `styles/tokens.test.ts` (existing pairs count): non-text at least 3:1 for
     the `accentWorkouts` icon (about 9.1:1 on `surface`, 10.5:1 on `background`), the
     `borderStrong` outline (3.2:1, 3.6:1) and the unavailable `textMuted` icon (about 6.0:1,
     6.9:1). The unavailable `colors.border` outline is exempt (inactive control), as today.
   - `WorkoutItemRow` passes axe for a first item of two, a middle item, a single item and a
     missing exercise; `WorkoutForm`'s existing axe checks pass.
   - `docs/accessibility.md` gets a `PENDING` manual row on both screens: a screen reader
     (VoiceOver iOS or TalkBack) announces each name above as a button, with no icon text, and
     the unavailable state; voice control (iOS Voice Control or Android Voice Access) operates
     `Move up`, `Move down` and `Remove` by speaking their names and shows them with "Show
     names" / labels; the focus ring is visible on each square; at 320 px the three squares sit
     on one line under the stepper; at 200% text size nothing overlaps.
6. **Bundle.** `npm run build` succeeds; each route's gzipped chunks grow by at most 0.6 kB
   against `main`, measured as in `ui-icons-actions-lists` criterion 5, and the built client JS
   holds exactly the eighteen lucide icon definitions of `IconName` (two new). The PR
   description gives the per-route table.
7. **Changed assertions, and only these.** This feature changes behaviour `workout-management`
   defined (visible labels `Move up`, `Move down`, `Remove`; Scope "three buttons") and
   `ui-icons-actions-lists` defined (these buttons have no icon):
   - `WorkoutItemRow.test.tsx` 51 and 60: `textContent` becomes `""`; the title at 54 may drop
     "as its visible text".
   - `WorkoutForm.test.tsx` 888-919: title says icon-only Move buttons have no visible text;
     the filter at 897-899 selects by `name.startsWith("Move")`; 901-908 expect six `""`;
     the `startsWith(visible)` loop at 917-919 is removed. 909-916 stay.
   - `WorkoutForm.test.tsx` 1212-1224: title and list drop `Move up, Squat`,
     `Move down, Bench press` and `Remove Bench press` (1216-1218), keeping the two `Sets`
     buttons.
   - `Icon.test.tsx`: two `ICON_CLASSES` entries after line 30; 170-172 and 188-193 sixteen /
     `16` become eighteen / `18`; the comment at 13 may name this feature.
   - Every other test listed in "Context" passes unchanged.
8. **Size and hygiene.** `npm test` (with coverage), `npm run typecheck` and `npm run lint`
   pass, with no new entry or higher count in `eslint-suppressions.json`. `WorkoutItemRow.tsx`,
   `WorkoutForm.tsx` and `WorkoutForm.test.tsx` end with no more raw lines than on `main`. New
   tests go in files under their limits (e.g. `WorkoutItemRow.test.tsx` or a new
   `WorkoutForm.item-icons.test.tsx`). No inline style in changed files mixes the `border`
   shorthand with a `borderColor` longhand.

## Edge cases
- **Unavailable under the finger.** `Move up` on the second item makes it first: focus stays on
  its `Move up`, now muted (`currentColor` icon, `colors.border` outline); the status region
  announces the move; a further tap does nothing.
- **Single item.** Both moves are muted; `Remove` keeps the accent icon.
- **Double tap on `Move up`.** Moves two places, as today (lines 782-789).
- **Missing exercise rows.** Same icons and colours; names use `Missing exercise`.
- **30 items (workout full).** `Add exercise` is muted; the item buttons are unaffected.
- **Narrow screen or 200% text.** The squares and 20 px icons do not scale with text size, so
  the row needs 160 px; it would wrap only below 160 px of content width, which no supported
  viewport reaches. The icon never shrinks (`flexShrink: 0`).
- **Remove next to the stepper.** Trash, not `Minus`, so it is not confused with the `−` above.
- **Voice users who say another word** ("Delete", "Arrow up"): it doesn't match; they use the
  platform's "Show names" or numbers overlay. Accepted (assumption 6).
- **Forced-colours mode.** The outline stays (system colour); icons take system colours.
  Manual check only.
- **An installed PWA updating.** The old version shows text buttons until the new service
  worker activates. Acceptable.

## Open questions / assumptions
Decided by the developer at the Herald Checkpoint, 2026-12-15:
1. **Icon-only buttons**, 48 px squares on one line, including at 320 px (not icon + label).
2. **Remove keeps `Trash2`** (`delete`), reused. Move icons `ArrowUp` / `ArrowDown` (`moveUp`,
   `moveDown`), as drafted.
3. **Colours:** all three icons `accentWorkouts` when available, `currentColor` (muted) when
   unavailable.
4. **No style rename.** First decided as a rename of `sessionActionStyle` to
   `actionButtonStyle`; dropped at the same Checkpoint once these buttons moved to
   `iconButtonStyle`, so `/session` files stay untouched.
5. **Border fix only for these three buttons.**

Herald's assumptions (no Guild coverage), confirmed at the same Checkpoint:
6. **No `title` tooltip.** storva is phone-first and touch has no hover; a `title` equal to the
   name would become a duplicate description some screen readers read twice; the app's other
   icon-only controls (`Done`, the set pencil) have none. Voice-control platforms show names
   on demand. WCAG 2.5.3 targets visible text labels, which these buttons no longer have; the
   names still start with the conventional word for each glyph.
7. **`Remove` pushed to the row's end.** It acts at once with no undo, and as a bare square
   it looks like its neighbours; the space lowers a mis-tap from `Move down`.
8. **Bundle cap 0.6 kB per route.** Two new icons at about 150-250 B each.
9. **One pass, not split.** Two icon names, one component's buttons.
10. **Shared surfaces.** This feature owns the `moveUp` and `moveDown` icon names. It reuses
    `delete`, `iconButtonStyle`, `unavailableButtonStyle` and `accentWorkouts` unchanged.
    Nothing is stored: no value range or deletion policy.
