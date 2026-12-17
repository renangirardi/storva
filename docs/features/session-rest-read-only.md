# Feature Brief: session-rest-read-only

> Status: done (2026-12-17).

## Context
Written by Herald (Feature Brief Mode) during `/quest-forge session-rest-read-only`.
Backlog entry: `docs/feature-backlog.md`, **session-rest-read-only** (added 2026-12-17 with
`rest-timer-bar-compact`). The developer's request (from Portuguese): on the workout in
progress, the rest edit button of each exercise sits against the divider line and the header
could look better. Remove rest editing during the workout: a user who needs more rest just
takes it, and rest is edited only in Edit exercise. Show the rest seconds closer to the
`0 of 3 sets done` text, more discreet, in italic.

This undoes `session-edit-rest-on-demand` (`done`) and the "rest editable during the session"
part of `workout-session` (`done`).

What exists today (verified 2026-12-17):
- `components/SessionExerciseSection.tsx` renders the `h2` name, then `SessionExerciseProgress`
  (a `p`, flex and wrapping, `marginBottom: spacing.sm`: `<n> of <m> sets done`, then the
  `Current` and `Done` markers), then `SessionRestValue`, then the set rows and actions.
- `components/SessionRestValue.tsx` shows `formatSessionRest(restSec)` (`Rest 90s`) on its own
  line with a pencil `Edit rest for <exercise>` (`iconToggleStyle`, `aria-expanded`). The pencil
  opens a `TextField` named `Rest (seconds) for <exercise>`, built on `useOnDemandFields`,
  `mustShowFields`, `pencilAction` and `restFields(exerciseId)` (`lib/domain/onDemandFields.ts`).
- The field's text goes through `onFieldInput({ kind: "rest", ... })`; `parseSessionField`
  turns it into the `SessionEdit` `{ type: "rest", exerciseId, restSec }`, which
  `applySessionEdit` writes to the entry's `restSec`. `sessionFieldKey` gives `rest-<id>` and
  `sessionFieldOrder` lists each exercise's rest key before its sets. Drafts live in memory only
  (`lib/domain/sessionDrafts.ts`, `lib/db/createSessionEditor.ts`); none is persisted.
- What is persisted: the session record's `exercises[].restSec` (`workoutSessionSchema`,
  `lib/domain/workoutSession.ts`), a snapshot of `defaultRestSec` at start. The rest timer bar
  reads it; `computeUpdatedDefaults` writes it to `defaultRestSec` at Finish; history shows it
  with `formatRestSeconds` (`rest 90s`). Records saved after an in-session edit hold the edited
  value in that same field: there is no separate override field.
- Editing an exercise on `/exercises` during a session changes nothing in the session, and
  Finish then sets the exercise's rest to the session's value (`workout-session`, criterion 23).
- `colors.textMuted` is the secondary text colour; dimmed (non-current) sections already set it
  as their inherited text colour (`dimmedSessionSectionStyle`, `styles/controls.ts`).

Likely touched: `components/SessionExerciseProgress.tsx` (gains the rest text),
`components/SessionExerciseSection.tsx`, `components/SessionRestValue.tsx` (deleted, or reduced
to the read-only text; Artificer's choice), `lib/domain/parseSessionField.ts`,
`lib/domain/applySessionEdit.ts`, `lib/domain/onDemandFields.ts`, `testing/sessionFields.ts`,
`testing/sessionRestHarness.tsx`, the tests listed in criterion 5, `docs/codemap.md`,
`docs/accessibility.md`.

## Scope
1. **Rest in the progress line.** Each exercise section shows its rest as `Rest <n>s`
   (`formatSessionRest`, unchanged) inside the progress line, right after
   `<n> of <m> sets done` and before the `Current` and `Done` markers. The rest text is italic
   and `colors.textMuted`, at the progress line's font size. There is no separate rest line
   between the progress line and the set rows.
2. **No rest editing during the session.** The `Edit rest for <exercise>` pencil and the
   `Rest (seconds) for <exercise>` field are removed. Rest is changed only in Edit exercise
   (`/exercises`), whose rest field is unchanged.
3. **The in-session rest path is removed, not left unreachable.** The `rest` session field
   kind, its key and its place in `sessionFieldOrder`, the `rest` `SessionEdit`, `restFields`,
   the rest `TextField` and pencil, and the test helpers' rest mapping are deleted.
   `formatSessionRest` stays (it now feeds the read-only text).
4. **Stored data is untouched.** `restSec` stays in the session schema with the same rules; the
   rest timer, Finish and history keep reading it. No migration, no new stored field.
5. **Tests follow** (criterion 5) and the docs are updated: `docs/codemap.md`,
   `docs/accessibility.md`.

## Out of scope
- `rest-timer-bar-compact` (`planned`): removing the exercise title from the rest timer bar and
  reducing its padding. The bar's label (`Rest for <exercise>`, `No rest for <exercise>`) and
  layout are unchanged here.
- Changing what Finish writes to `defaultRestSec` (open question 2).
- Making an Edit exercise change during a session reach that session's rest or timer.
- Any other change to the exercise section: heading, markers, set rows, set pencils, actions.
- Showing rest in minutes, or changing history's `rest 90s` text.

## Acceptance criteria
Tests use Push day (Bench press, `restSec` 90, 3 sets; Running, `restSec` 60), as today.

1. **Read-only rest in the progress line.** With Bench press current and no set done, its
   section's progress paragraph has, in this order, the texts `0 of 3 sets done`, `Rest 90s`
   and `Current`. The `Rest 90s` element has `fontStyle: "italic"` and `color`
   `colors.textMuted`, and sets no font size of its own. Running's (dimmed) section shows
   `Rest 60s` the same way. An entry with `restSec` 0 shows `Rest 0s`; one with 1800 shows
   `Rest 1800s`. No element between the progress paragraph and the first set row holds rest
   text. *(test)*
2. **No in-session rest edit** (changes `session-edit-rest-on-demand`, all criteria, and
   `workout-session`'s "rest editable during the session"). In every state of `/session`
   (start, after `Mark exercise done, Bench press`, with every exercise done), no button named
   `Edit rest for <exercise>` and no textbox named `Rest (seconds) for <exercise>` exists, and
   tabbing through a section reaches no rest control. Edit exercise still shows and saves
   `Rest (seconds)` as before. *(test)*
3. **The rest value still comes from the session record.** At start each entry's `restSec`
   equals its exercise's `defaultRestSec`. A stored in-progress session whose Bench press entry
   has `restSec` 120 while the exercise's default is 90 (as an earlier in-session edit left it)
   loads with no error and shows `Rest 120s`, a rest timer of `2:00`; Finish sets Bench press's
   `defaultRestSec` to 120; history shows `rest 120s`. Changing Bench press's rest to 45 in
   Edit exercise during the session leaves the session's `Rest 90s` and the timer's `1:30`
   unchanged (`workout-session`, criterion 23, unchanged). *(test)*
4. **No in-session rest code left.** `SessionFieldInput` has no `rest` kind and `SessionEdit` no
   `rest` type; `sessionFieldOrder` returns no `rest-` key; `restFields` and the rest
   `TextField` no longer exist; `testing/sessionFields.ts` has no `Rest (seconds) for ` mapping
   and `testing/sessionRestHarness.tsx` is gone. `workoutSessionSchema` is unchanged. Type
   check and lint pass. *(test: existing unit tests of `sessionFieldOrder`; review)*
5. **Existing tests change only as this Brief allows.** This is the line that authorises
   changing them:
   - Deleted, as their subject is the in-session edit: `components/SessionRestValue.test.tsx`,
     `components/SessionScreen.rest-on-demand.test.tsx`,
     `components/SessionScreen.rest-on-demand-drafts.test.tsx`,
     `lib/domain/onDemandFields.rest.test.ts`; the rest pencil cases of
     `components/SessionSetDone.contrast.test.tsx`; `hands rest changes to onFieldInput` in
     `components/SessionExerciseSection.test.tsx`; the `rest` cases of
     `lib/domain/parseSessionField.test.ts` and `lib/domain/applySessionEdit.test.ts`; in
     `components/SessionScreen.restTimer.test.tsx` and
     `components/SessionScreen.restTimerEdges.test.tsx`, the cases about a typed but unsaved
     rest and about rest stored during a run (`rest-timer-countdown`, criteria 2 and 3 and edge
     "A typed but unsaved rest", which this Brief retires).
   - Setup changed, assertions kept: tests that typed a rest only to reach a value (0, 1, 120,
     1800) seed the stored session's `restSec` instead, in the two rest timer files above,
     `components/SessionScreen.restBeep.test.tsx` and `components/SessionScreen.wakeLock.test.tsx`.
   - Field swapped, assertions kept: tests that used the rest field as an example of any field
     use a set field (for example `Load (kg) for set 1 of Bench press`) in
     `components/SessionScreen.saving.test.tsx`, `components/SessionScreen.scroll-guards.test.tsx`,
     `components/SessionEditorView.test.tsx`, `components/SessionEditorView.focus.test.tsx`,
     `hooks/useSessionEditor.test.ts`, `lib/db/createSessionEditor.test.ts`,
     `lib/db/createSessionEditor.onStored.test.ts`, `lib/db/createDraftAttempts.test.ts`,
     `lib/db/editWorkoutSession.test.ts`, `lib/domain/sessionDrafts.test.ts` and
     `lib/domain/sessionScrollTarget.test.ts`.
   - Lists of on-screen controls drop the rest pencil and field:
     `components/SessionScreen.scroll.test.tsx` (`NAMES.button`) and
     `components/SessionScreen.strict-mode.test.tsx`; `components/SessionScreen.test.tsx`'s
     "progress, rest and sets, in order" reads rest from the progress line.
   - `components/SessionScreen.test.tsx`: "stores Bench press rest 120" is deleted; the five
     `Rest (seconds) for Bench press` invalid-input rows (`restRequired`, `restNotWhole` x2,
     `restRange` x2) and the rest `0` and `1800` boundary rows are removed; the `inputmode`
     case drops the rest field; "shows the stored values again after a reload", the
     `findOpenField` case, "keeps what was typed, shows the message, and drops it after the next
     good write" and "keeps Couldn't save after the editor is replaced, and writes nothing" use
     `Load (kg) for set 2 of Bench press` instead of the rest field; "shows a change made in
     another window" reads `Rest 45s` from the progress line instead of the rest field.
   - Every other test, and every case not named above, passes unchanged, including
     `EditExerciseScreen`, `ExerciseForm` and `NewExerciseScreen` tests and
     `lib/domain/formatSessionRest.test.ts`. *(test, review)*
6. **Accessibility and docs.** `SessionScreen` has no axe violations with a current and a dimmed
   section. `colors.textMuted` on `colors.surface` and on `colors.background` is checked at 4.5:1
   or more in `styles/tokens.test.ts` (added if missing). The rest is real text read in order
   (`0 of 3 sets done`, `Rest 90s`, `Current`); italic is never the only carrier of meaning.
   `docs/accessibility.md` replaces the `session-edit-rest-on-demand` PENDING row with a PENDING
   row for this feature: the progress line read with a screen reader, and at 320 px with
   `Rest 1800s` and both markers (it wraps, no horizontal scroll). `docs/codemap.md` no longer
   lists the removed rest pencil, `restFields` or `SessionRestValue` as editable rest.
   *(test, review)*

## Edge cases
- **A session saved with an edited rest.** Loads and shows that value everywhere (criterion 3).
  It can no longer be changed in the session; Finish writes it to the default as today.
- **Rest 0.** `Rest 0s` in italic; the bar keeps `No rest for <exercise>` with Start unavailable.
- **Rest 1800 on a 320 px screen** with `Current` and `Done`: the line wraps (`flexWrap`
  already set); nothing overflows.
- **Dimmed section.** Its inherited colour is already `textMuted`; the rest text is the same
  colour as the progress text there, told apart by italic and by its words.
- **A draft open when the new version loads.** Drafts are in memory only, so an update or
  reload drops any half-typed rest; nothing stored refers to a rest draft.
- **Edit exercise during a session.** The session keeps its rest; Finish overwrites the
  exercise's new rest with the session's value (pre-existing; open question 2).

## Open questions / assumptions
Resolved at the Herald Checkpoint (2026-12-17): every default below was approved. The Quest Brief
was amended as proposed in 1, and 2's alternative was added to the backlog as
`finish-keeps-rest-default`.

1. **Quest Brief amendment (needs the developer's decision at this Checkpoint).** The approved
   Quest Brief says "Rest time can also be changed during the session" (Scope, Train) and app
   criterion 2 step 3 says "change one exercise's rest time" during the session, checked in
   step 6. Proposed: Train drops that sentence and reads "Rest time is changed in the exercise's
   edit screen, not during the session."; step 3's bullet becomes "before starting, change one
   exercise's rest time in its edit screen"; step 6 keeps "the rest time changed in step 3".
   Herald has not edited the Quest Brief.
2. **Finish and an Edit exercise rest change made mid-session.** With in-session edit gone, the
   session's rest always equals the start value, so Finish's "rest time: the value used in the
   session" can only undo a rest changed in Edit exercise during the session. Default: keep
   Finish as is (this Brief stays a UI change). Alternative: Finish stops writing
   `defaultRestSec`, which amends the Quest Brief's "Learn from the last session" and
   `workout-session` criteria 12-14 and 23; better as its own backlog entry.
3. **Placement.** Default: on the progress line, after the count, before the markers. The
   alternative, a line of its own directly under it with no gap, keeps the markers next to the
   count.
4. **Text.** Default: `Rest 90s` and `Rest 0s`, unchanged. Not `No rest` for 0.
5. **"Discreet".** Default: italic plus `textMuted`, same font size; a smaller size is not used,
   for legibility on a phone during a workout.
6. **Size.** One Artificer pass: no new module or screen, six criteria, and no part the
   developer could use alone. The cost is test churn (criterion 5, about 27 files, mostly
   mechanical). If the Artificer Checkpoint finds it too large, the fallback split is this
   Brief without Scope item 3, then `session-rest-edit-removal` for the domain and its tests.
