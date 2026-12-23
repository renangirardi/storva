# Feature Brief: secondary-button-border-longhands

> Status: approved at the Herald Checkpoint (2026-12-22), with all defaults.

Written by Herald (Feature Brief Mode) during `/quest-forge secondary-button-border-longhands`.
Backlog entry: `docs/feature-backlog.md`, **secondary-button-border-longhands**. Source:
`process-gaps/2026-12-14-border-shorthand-with-unavailable-style.md` (escaped defect).

## Title
Secondary button border longhands: a button that goes unavailable and back keeps its
`borderStrong` outline.

## Context
The Quest Brief's "Look" goal fixes warm-grey outlines (`borderStrong`) for controls; this
repairs a case where the outline changes colour after use. It changes no intended look.

**The defect.** `secondaryButtonStyle` (`styles/controls.ts` 107-114) and the option button in
`components/ExercisePicker.tsx` (179) set the outline with the `border` shorthand.
`unavailableButtonStyle` (238-242) adds only `borderColor`. When the button becomes available
again, React clears `borderColor` but does not re-apply the unchanged `border`, so the outline
falls back to `currentColor` (the near-white `text`). In development React also logs
`... a style property during rerender ...`. `iconButtonStyle`, `sessionActionStyle` and
`badgeStyle` already avoid this with longhands.

**Where the override is toggled on one element:**

| Caller | Unavailable, then available again | Seen by a user today? |
|---|---|---|
| `SetsStepper` `−` / `+` (53-55) | leaving 1 / leaving 20 | yes |
| `WorkoutForm` `Add exercise` (321-322) | removing an item at 30 | yes |
| `ExercisePicker` option (179, 186) | its item removed, or below 30 | no, latent (a) |
| `RestTimerButton` (21-23) | unavailable straight to `Stop rest` | no, latent (b) |

- (a) Items can't be removed while the modal is open, and each opening remounts it.
- (b) `RestTimerBar` only starts a run when Start is available, so the button always passes
  through the primary look first. Its other transitions are correct today.

Modules touched (`docs/codemap.md`): `styles/`, `components/` (`ExercisePicker.tsx` and tests).

## Scope
1. **`secondaryButtonStyle`** replaces `border` with `borderWidth: 1`, `borderStyle: "solid"`
   and `borderColor: colors.borderStrong`. Its other keys and its name stay.
2. **`ExercisePicker`'s option button** makes the same replacement. Its static style moves to a
   named export in `styles/controls.ts`, so the file, which is in the size baseline, does not
   grow (Warden W2, approved by the developer on 2026-12-23).
3. **`SetsStepper`, `WorkoutForm` and `RestTimerButton` need no source change**: the shared
   style fixes them. `primaryButtonStyle` keeps `border: "none"`. It shares no border key with
   the longhands, and React clears removed keys before setting new ones, so moving between the
   primary and secondary looks stays right in both directions (criterion 5).
4. **Docs.** The process-gap entry's status says it is fixed here and names `RestTimerButton`
   as a fourth, latent caller. The new `components/RestTimerButton.test.tsx` takes that
   component off `docs/conformance.md` row 39 and lowers the count in the
   `matching-test-files` backlog entry from 13 to 12.

## Out of scope
- `border` shorthands with no longhand override on the same element: `inputStyle`,
  `archiveButtonStyle`, `primaryButtonStyle`, `dangerButtonStyle`, the panels of `ConfirmDialog`
  and `ExercisePicker`, `UpdateBanner`, `SessionProgressBar`, `SessionExerciseProgress`.
- Any change to `unavailableButtonStyle`, tokens, labels, `aria-disabled`, focus or behaviour.
- A lint rule or source scan against mixing shorthand and longhand (assumption 3).
- `focus-on-unavailable-controls` (it owns `disabled` versus `aria-disabled`) and the other
  files of `matching-test-files`.

## Acceptance criteria
In criteria 2-5, "restored" means the same DOM element has the same inline `borderWidth`,
`borderStyle`, `borderColor`, `color` and `cursor` as at its first available render, with
`borderWidth` `1px`, `borderStyle` `solid` and `borderColor` `toRgb(colors.borderStrong)`.
Properties are compared one by one, not by `cssText`. While unavailable, `borderColor` is
`toRgb(colors.border)` and `color` is `toRgb(colors.textMuted)`. During each round trip
`console.error` gets no message containing `a style property during rerender`.

1. **Shared style.** `secondaryButtonStyle` has `borderWidth` `1`, `borderStyle` `"solid"` and
   `borderColor` `colors.borderStrong`, and no `border` key. Every key of
   `unavailableButtonStyle` is also a key of `secondaryButtonStyle`.
2. **`SetsStepper`.** With a parent holding the value: from 2, `−` then `+` leaves `−` restored
   after being unavailable at 1; from 19, `+` then `−` leaves `+` restored after being
   unavailable at 20.
3. **`WorkoutForm`.** Starting with 29 items, adding a 30th through the picker makes
   `Add exercise` unavailable; removing one item leaves it restored.
4. **`ExercisePicker`.** With the picker kept open and re-rendered with new `items`, the
   `Squat` option is restored after both round trips: added and then no longer added; and at
   the 30-item limit and then at 29 items.
5. **`RestTimerButton`.** Its looks are primary (Start), secondary (Stop) and unavailable
   (Start). For each of the six moves from one look to another on the same element, the five
   properties equal those of a fresh render of the target look. This includes unavailable to
   secondary (the defect), and primary to and from both others, where the primary look has
   `borderStyle` `none`. No move logs the message above.
6. **Nothing else changes.** Only one existing assertion changes: `styles/controls.test.ts`
   lines 26-28 (`secondaryButtonStyle.border`) become the three longhand checks of criterion 1.
   Line 29 (`inputStyle.border`) and every other existing test pass unchanged. `npm test`,
   `npm run typecheck`, `npm run lint` and `npm run build` pass, with no new entry or higher
   count in `eslint-suppressions.json`.

## Edge cases
- **First render already unavailable** (`SetsStepper` at 1, a form opened with 30 items): the
  muted look shows, and the first change to available shows the `borderStrong` outline.
- **Typed values.** Typing `5` over `1` in the sets field also makes `−` available; the result
  is the same as with the buttons.
- **Focus.** The button stays the same element, so focus is kept as today.
- **Users that never toggle** (`ConfirmDialog`, `ConfirmedDiscardButton`,
  `MuscleGroupRenameForm`, `MuscleGroupRowActions`, `MuscleGroupsLinkSection`,
  `ProgressGroupsSection`, `SessionExpiryNoticeMessage`): same computed border as before.
- **jsdom.** It may handle a cleared longhand differently from Chrome. The `console.error`
  check still fails on the old code, so the tests of criteria 2-4 and criterion 5's unavailable
  to secondary move must be seen failing before the fix. The other five moves pass already.

## Open questions / assumptions
No open question needs the developer. Defaults Herald settled, open to override at the
Checkpoint:
1. **`RestTimerButton` is included**, as a test only. It was in neither the backlog entry nor
   the process gap. Set aside: leaving it out, since its defect can't be reached today.
2. **`ExercisePicker` is fixed although latent.** The backlog entry names it, and the fix is
   the same three lines.
3. **No automated guard.** React already logs this mistake in development. Whether lint should
   enforce it stays with the process gap's note. Set aside: a source scan in `styles/`.
4. **Other shorthands stay**, because nothing overrides them on the same element.
5. **One pass, not split.** Two style edits and their tests; nothing is stored, so there is no
   value range or deletion policy.
