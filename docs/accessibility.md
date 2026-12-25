# Accessibility

storva follows the UX/Frontend Guild's "Accessibility baseline (WCAG AA)".
This file does not restate that baseline. It records how the baseline was
checked for this Quest.

## How it is checked
- **Lint**: `eslint-plugin-jsx-a11y` rules promoted to errors in
  `eslint.config.mjs` (runs in the CI Lint job).
- **Component tests**: `vitest-axe` assertions (`toHaveNoViolations`) in
  component test files. jsdom cannot compute colour contrast, so contrast is
  covered by the token pairs below and by Lighthouse.
- **Lighthouse CI**: Accessibility category, minimum score 90, with two
  triggers in `.github/workflows/accessibility.yml` (threshold in
  `lighthouserc.cjs`): each successful Vercel Preview deployment
  (`deployment_status` events), and a manual `workflow_dispatch` run with the
  staged production deployment's `url` and `commit`, started at `/quest-ship`
  before promotion (procedure in `docs/architecture.md` section 7). A
  `Production` `deployment_status` run shown as skipped is not an audit. It
  audits only the home page (`/`) of the preview, or of the staged deployment
  for a dispatched run, in one automated run; no other
  route is audited by CI. Each run's report is kept as the `lighthouse-report`
  workflow artifact, with the Vercel bypass secret redacted; the artifact was
  present for the runs on PR #6, PR #7 and PR #10.

## Lighthouse Accessibility score history
| Date | Pull request / commit | Score | Notes |
|---|---|---|---|
| 2026-12-04 | PR #6 / `5f446a1` | 100 | Home page only, automated. |
| 2026-12-04 | PR #7 (`workout-history`) / `97a1125` | 100 | Home page only, automated (`https://storva-kd2vx32ju-renan-7e40.vercel.app/`). First production deploy (`4abe9e4`) followed this merge. |
| 2026-12-05 | PR #10 (Guildhall 0.1.40) / `1a07c1f` | 100 | Home page only, automated. First run with the report in `lighthouse-report/`; bypass header redacted. |
| 2026-12-06 | PR #11 / `b5eb125` | 100 | Home page only, automated (`https://storva-iu4m8aou8-renan-7e40.vercel.app/`). One run for the PR's nine features, including `ui-palette-refresh`, `ui-icons-navigation` and `ui-icons-actions-lists`. Production deploy (`f0e6310`) followed this merge. |
| 2026-12-21 | `lighthouse-on-staged-deployment` (PR #40) / `30f8606` | 100 | Home page only, automated, run before promotion: `workflow_dispatch` run 50863232618 (success) against the staged production deployment `https://storva-oao91azs5-renan-7e40.vercel.app/`. First use of the pre-promotion audit. The staged URL is behind Vercel Deployment Protection (SSO redirect without a header); the existing `VERCEL_AUTOMATION_BYPASS_SECRET` worked (the report audited the app, not the login page). The `deployment_status` run for `30f8606` (50861032622) was skipped, so Vercel does send `deployment_status` for staged production deployments. The event arrived with environment `Production` (GitHub deployment 8734407263), which the Preview job filters out. Promoted at 2026-12-21T17:57Z. |
| 2026-12-21 | `home-title-refresh` / `8c20095` | 100 | Home page only, automated. No separate run: `8c20095` is included in `30f8606`, audited by run 50863232618 (row above). |
| 2026-12-25 | `export-reminder` (PR #59) / `61ad663` | at least 90 (exact value not read) | Home page only, automated, run before promotion: `workflow_dispatch` run 51697327627 (success) against the staged production deployment. One run for the deploy's fourteen features. Live since about 2026-12-25T02:11Z. |

Not yet audited: every route other than `/` (`/exercises`, `/workouts`,
`/session`, `/history`, `/history/entry`, `/settings`), the installed app on a
device, and the manual checks below.

## Token contrast notes
- `colors.border` on `colors.background` is about 1.7:1 (1.5:1 on `surface`), below the 3:1
  non-text floor. It is decorative only, and kept for inactive controls. Any
  boundary that identifies a component uses `colors.borderStrong` (about
  3.6:1 on `background`, 3.2:1 on `surface`; `ui-palette-refresh`).
- `colors.primary` is a fill under `text` (about 4.7:1), never a text colour.
  As a fill on `surface` it is about 2.9:1, which is fine because a filled
  button is identified by its label text (`ui-palette-refresh`).
- Icon controls on `/session` (`session-set-row-icons`): the off outline `borderStrong` is
  about 3.6:1 on `background` and 3.2:1 on `surface`; the `colors.text` icon, and the `colors.text`
  fill (Edit on), about 16.0:1 on `background` and 13.9:1 on `surface`; the `success` fill
  (Done on) about 5.3:1 on `background` and 4.6:1 on `surface`; the `colors.background` icon
  on the `colors.text` fill about 16.0:1 and on the `success` fill about 5.3:1. All at least 3:1.
- Exercise action buttons on `/session` (`session-exercise-actions-icons`): the `accentWorkouts` icon
  about 10.5:1 on `background` and 9.1:1 on `surface`; the `success` icon (Mark exercise done) about
  5.3:1 and 4.6:1; the `success` fill about 5.3:1 and 4.6:1; the `background` icon and label on the
  `success` fill (Mark exercise not done) about 5.3:1; the `text` label on `background` about 16.0:1 and
  on `surface` 13.9:1; the `borderStrong` outline as above. Non-text pairs at least 3:1, text at least 4.5:1.
- Home brand mark (`home-title-refresh`): the `colors.text` icon on the `colors.primary` tile about
  4.7:1; the `colors.primary` tile on `background` about 3.4:1 (the non-text floor is 3:1); the
  `colors.text` wordmark on `background` about 16.0:1. The tile is decorative (`aria-hidden`).
- Workout form item buttons (`workout-form-item-actions-icons`): the `accentWorkouts` icon about 9.1:1 on `surface` and 10.5:1 on `background`; the `borderStrong` outline 3.2:1 and 3.6:1; the unavailable `textMuted` icon about 6.0:1 and 6.9:1. Non-text pairs at least 3:1; the unavailable `colors.border` outline is exempt (inactive control).
- Rest timer bar on `/session` (`rest-timer-countdown`): `text` (running digits), `textMuted` (idle digits) and
  `accentWorkouts` (`Rest over`, ended digits) on `surface` are already in the 4.5:1 checks of `styles/tokens.test.ts` (about 13.9:1,
  6.0:1 and 9.1:1). The bar's top edge `borderStrong` on `background` is about 3.6:1.

## Manual screen-reader / keyboard spot checks
| Date | Pattern tested | Tool | Outcome |
|---|---|---|---|
| - | Wake lock notice in the rest timer bar (`rest-timer-wake-lock`): `aria-live="polite"`, one line at 320 px, no extra `status` or `alert` | - | PENDING: no manual check done yet. |
| - | Update banner (`pwa-offline-shell`); on the Android phone with the banner shown on `/exercises/new` (`update-banner-focus-clearance`, criterion 6): moving through the fields with the soft keyboard's Next key, and Tab with a hardware keyboard if at hand, leaves no focused field under the banner, also with larger text and after rotating; if the banner arrives while a field is being filled in, typing goes on in that field; TalkBack still reads the banner and stays on the same control when the page scrolls | - | PENDING: no manual check done yet. |
| - | Blocking message (`pwa-offline-shell`), also closed by the browser (`database-close-handling`) | - | PENDING: no manual check done yet. |
| - | Confirmation dialog (`exercise-management`) | - | PENDING: no manual check done yet. |
| - | Exercise picker (`workout-management`) | - | PENDING: no manual check done yet. |
| - | Move-button reordering (`workout-management`) | - | PENDING: no manual check done yet. |
| - | `Sets` stepper (`workout-management`) | - | PENDING: no manual check done yet. |
| - | Set row: fields (shown when the pencil is open) plus `Done`, now an icon toggle checkbox (`workout-session`; the `Done` icon is also covered by the `session-set-row-icons` row below) | - | PENDING: no manual check done yet. |
| - | `Add set` / `Remove last set` (`workout-session`) | - | PENDING: no manual check done yet. |
| - | Home in-progress section, and focus after `Discard` (`workout-session`) | - | PENDING: no manual check done yet. |
| - | Section for a workout in progress that can't be read, and its dialog (`workout-session`, criterion 24l) | - | PENDING: no manual check done yet. |
| - | `Current` marker and dimmed sections on `/session` (`session-current-exercise-focus`) | - | PENDING: no manual check done yet. |
| - | Scroll and focus move to the next exercise, or to `Finish workout`, after the current exercise becomes done, by `Mark exercise done` and by the last `Done` check, with a screen reader and with reduced motion (`session-scroll-to-next-exercise`, criterion 19) | - | PENDING: no manual check done yet. |
| - | History list (`workout-history`, criterion 40) | - | PENDING: no manual check done yet. |
| - | History pager `History pages` (`history-pagination`): a screen reader (VoiceOver iOS or TalkBack) announces the navigation and the `Older workouts` / `Newer workouts` links, focus lands on the first entry's link after following one, and the pager wraps without horizontal scrolling at 360 px | - | PENDING: no manual check done yet. |
| - | History entry detail (`workout-history`, criterion 40) | - | PENDING: no manual check done yet. |
| - | Delete-entry dialog, focus after cancel, after success and after failure (`workout-history`, criterion 40) | - | PENDING: no manual check done yet. |
| - | `/workouts` badges, screen reader and 320 px (`workouts-exercise-badges`) | - | PENDING |
| - | Set rows on `/session` shown as text, the `Edit set <n> of <exercise>` pencil, its `aria-expanded` state and focus on open and close, with a screen reader and at 320 px (`session-edit-sets-on-demand`, criteria 2 and 3) | - | PENDING: no manual check done yet. |
| - | Workout form item buttons `Move up`, `Move down` and `Remove` on `/workouts/new` and `/workouts/edit` (`workout-form-item-actions-icons`): a screen reader (VoiceOver iOS or TalkBack) announces each name as a button, with no icon text, and the unavailable state; voice control (iOS Voice Control or Android Voice Access) operates them by speaking their names and shows them with "Show names" / labels; the focus ring is visible on each square; at 320 px the three squares sit on one line under the stepper; at 200% text size nothing overlaps | - | PENDING: no manual check done yet. |
| - | Home heading on `/` (`home-title-refresh`): a screen reader (VoiceOver iOS or TalkBack) announces "storva, heading level 1" with no mark or tagline announced (the tile is `aria-hidden`); at 320 px and 200% text size the mark and `storva` do not overlap or clip | - | PENDING: no manual check done yet. |
| - | Rest on `/session` shown as read-only `Rest <n>s` italic text on the progress line, after `<n> of <m> sets done` (`session-rest-read-only`, criteria 1 and 6): with a screen reader it reads as plain text in order, with no control; legible at 320 px and 200% text size without overlapping the markers | - | PENDING: no manual check done yet. |
| - | Set rows on `/session` (`session-set-row-icons`, criterion 4): with a screen reader, Done announced as "Done, set 2 of Bench press, checkbox, not checked / checked"; the pencil's expanded and collapsed state; the focus ring visible on both controls, at 320 px | - | PENDING: no manual check done yet. |
| - | `Add set`, `Remove last set` and `Mark exercise done` / `not done` on `/session` (`session-exercise-actions-icons`): with a screen reader, names announced unchanged (for example "Add set, Bench press, button"), the unavailable state announced as dimmed, the filled look on the done exercise; the focus ring visible on all three, at 320 px | - | PENDING: no manual check done yet. |
| - | Progress bar on `/session` (`session-progress-bar`): with a screen reader, "Workout progress, progress bar" with the value read as "<d> of <n> sets done"; the sticky band stays at the top while scrolling at 320 px; keyboard focus and scrolls to the next exercise are not covered by the band; the Discard and Finish confirm dialogs paint above the band (`zIndex: 1`) | - | PENDING: no manual check done yet. |
| - | Archive on `/workouts/edit` (`workout-archive`): a screen reader (VoiceOver iOS or TalkBack) announces `Archive workout` / `Unarchive workout` as a button, keeps focus on it after the tap, announces the `This workout is archived...` status note and a failure alert; the `Archived` heading and list on `/workouts` and `All your workouts are archived.` with the `Workouts` link on Home; at 320 px and 200% text size nothing clips, `Delete workout` wraps below the archive button and nothing scrolls sideways | - | PENDING: no manual check done yet. |
| - | Rest timer bar on `/session` (`rest-timer-countdown`): the `Start rest` / `Stop rest` name change heard with a screen reader, `Rest over` announced once and the seconds never announced, focus not hidden under the bar when tabbing to `Discard workout` and `Finish workout`, the bar and `30:00` with `Stop rest` on one line at 320 px | - | PENDING: no manual check done yet. |
| - | Muscle groups on `/settings/muscle-groups` (`muscle-group-management`): a screen reader (VoiceOver iOS or TalkBack) announces the `Manage muscle groups` link on `/settings`, the add and rename fields with their errors, `Delete <name>` and its confirm dialog, with focus kept sensibly after each; at 320 px and 200% text size nothing clips or scrolls sideways | - | PENDING: no manual check done yet. |
| - | Muscle-group picker on the exercise form and the badges on `/exercises` (`exercise-muscle-groups`): a screen reader announces the checkbox group, its error (`aria-invalid`, `aria-describedby`) and focus on the first failing checkbox; the delete-blocked message on `/settings/muscle-groups`; at 320 px the badges wrap | - | PENDING: no manual check done yet. |
| - | `/progress` (`progress-dashboard`, `progress-load-increase`): a screen reader reads the headings, the overall and per-group counts and the load-increase percentages in order as plain text, with the empty states; the Home `Progress` link; legible at 320 px and 200% text size | - | PENDING: no manual check done yet. |
| - | Backup section on `/settings` and Home's `Go to Backup` link (`data-export`, scope items 9-10, criterion 6): with a screen reader, the `Backup` heading and `Export` button; `Export` stays focused and is unavailable while working; `Backup download started...` is announced politely and a failure as an alert. The Brief also asks, on the Android phone in airplane mode, that `Export` puts a file in Downloads that opens as JSON (no record that this was done) | - | PENDING: no manual check done yet. |
| - | Export dialog for damaged data (`data-export`, scope item 5): focus starts on `Cancel`; a screen reader reads the message and the lists of what is left out as the dialog's description; long details scroll, reachable by keyboard, with the buttons still visible; `Cancel` and Escape return focus to `Export`, and focus is on `Export` after `Export without them` | - | PENDING: no manual check done yet. |
| - | Import on `/settings` and its confirmation dialog (`data-import`, criteria 2, 4 and 6): a screen reader reads the confirmation and announces the result (success politely, refusals and failures as alerts); focus starts on `Cancel` and ends on `Import`; `Import` and `Export` are unavailable while the other works; the hidden file input can't be reached. On the Android phone, also the manual checks of criterion 6 a-c (file picker, airplane-mode round trip, a file received through another app) | - | PENDING: no manual check done yet. |
| - | Export reminder on Home (`export-reminder`, scope items 3-5, criterion 6): a screen reader announces the box (`role="status"`) once, not again on a recheck with the same result; `Go to Backup` and `Later` are operable and wrap on a narrow screen; after `Later`, focus moves to Home's first `h2` unless it was moved elsewhere | - | PENDING: no manual check done yet. |
| - | Unreadable exercises: section and delete on `/exercises`, the state on `/exercises/edit`, labels and refusals in workouts (`unreadable-exercise-list`, `-editing`, `-in-workouts`): button names, including `<i> of <n>`; focus starts on `Cancel`, returns to the button on cancel and lands where the Briefs say after a delete or when the state replaces an open form; blocked messages are alerts; `Save` with an unreadable row focuses its `Remove` | - | PENDING: no manual check done yet. |
| - | Unreadable workouts on `/workouts`, Home and `/workouts/edit` (`unreadable-workout-list`, `-start`, `-editing`): button names, including `<i> of <n>`; dialog and focus after cancel, block, failure and delete, and when the state replaces an open form; the in-progress block and the `Start` refusal are announced as alerts | - | PENDING: no manual check done yet. |
| - | Unreadable entries on `/history` and their detail, unknown status included (`unreadable-session-records`): the row's `Delete from history` name and dialog; after a row delete, the status line takes focus and is announced, every time; focus returns to the button on cancel, Escape or failure | - | PENDING: no manual check done yet. |
| - | Unreadable muscle groups on `/settings/muscle-groups` (`unreadable-muscle-group-records`): button names, the linked-exercise block and rename refusal as alerts, the dialog, and focus after cancel, block, failure and delete (the section heading, or `New muscle group`) | - | PENDING: no manual check done yet. |
| - | Buttons busy with a save or delete (`focus-on-unavailable-controls`, criterion 6), on the Android phone with TalkBack: on a blocked delete, a failed or refused save and a confirmed delete, focus is not lost, the result is announced, and the short "disabled" state is not disturbing. With a keyboard, Tab stays in a busy dialog. The look does not change while busy (confirmed by the developer, 2026-12-25) | - | PENDING: no manual check done yet. |
