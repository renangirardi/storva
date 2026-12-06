# Feature Brief: ui-palette-refresh

> Status: approved at Herald Checkpoint (2026-12-05).

Written by Herald (Feature Brief Mode) during `/quest-forge ui-visual-refresh`.
Herald's size check split that feature into three slices, and this file covers
the first one. Backlog entry: `docs/feature-backlog.md`, **ui-palette-refresh**.
The developer approved these points before drafting: the split; the palette
direction; `lucide-react` as the icon source for the later slices; and the
Quest Brief amendment ("Look"). They are recorded under "Open questions /
assumptions".

## Title
A warmer palette: warm greys, a deep orange primary and one accent colour per
area, with `borderStrong` for component boundaries. Only the look changes;
behaviour stays the same.

## Context
After manual testing, the developer said the app works well but looks
"harsh/stiff". They want it "more inviting and friendly". The Quest Brief's
"Look" paragraph (amended at this Checkpoint) records that reason. That
reason is the visual-identity case the UX/Frontend Guild requires before a
Quest moves away from its default palette (annex `default-tokens.md`).

**What exists today:**
- `styles/tokens.ts` holds the Guild's cool-grey (zinc) defaults with a blue
  `primary` (`#2563eb`). It has no `borderStrong`.
- Component boundaries use `colors.textMuted`, because `colors.border` is
  under 3:1 (`docs/conformance.md` row/note 10). The places are:
  - `styles/controls.ts`: `secondaryButtonStyle` and `inputStyle`;
  - `components/ConfirmDialog.tsx`;
  - `components/ExercisePicker.tsx` (two places);
  - `components/UpdateBanner.tsx` (two places);
  - the divider in `components/SessionSetRow.tsx`.
- Every colour in `/app` and `/components` comes from `colors`. That includes
  `app/layout.tsx` (`themeColor`, body) and `app/manifest.ts`
  (`theme_color`, `background_color`). Tests compare against token names,
  not hex values (`UpdateBanner.test.tsx`, `ConfirmDialog.test.tsx`).
- Home's main nav (`app/page.tsx`) is a plain column of text links
  (`navLinkStyle`). Page titles use `pageTitleStyle` or inline `h1` styles,
  all in `colors.text`.

Modules likely touched (`docs/codemap.md`):
- `styles/tokens.ts` and `styles/controls.ts`;
- `app/page.tsx` and the area pages under `app/workouts`, `app/exercises`,
  `app/history` and `app/settings`;
- `components/SessionScreen.tsx`, `SessionEditorView.tsx`,
  `ConfirmDialog.tsx`, `ExercisePicker.tsx`, `UpdateBanner.tsx` and
  `SessionSetRow.tsx`.

## Scope
There is no new module, route, dependency or stored data.

1. **New palette in `styles/tokens.ts`.** `colors` gets exactly these values:

   | Token | Value | Role |
   |---|---|---|
   | `background` | `#1c1917` | page (warm near-black) |
   | `surface` | `#292524` | cards, sections, inputs |
   | `text` | `#f5f5f4` | body text |
   | `textMuted` | `#a8a29e` | secondary text only, never a boundary |
   | `border` | `#44403c` | decorative only (under 3:1, kept for inactive controls) |
   | `borderStrong` | `#78716c` | **new**: any boundary that identifies a component |
   | `primary` | `#c2410c` | filled primary buttons/links, never text colour |
   | `danger` | `#991b1b` | unchanged |
   | `success` | `#16a34a` | unchanged |
   | `warning` | `#ca8a04` | unchanged |
   | `accentWorkouts` | `#fbbf24` | **new**: Workouts area (amber) |
   | `accentExercises` | `#34d399` | **new**: Exercises area (green) |
   | `accentHistory` | `#38bdf8` | **new**: History area (blue) |
   | `accentSettings` | `#a78bfa` | **new**: Settings area (violet) |

   `sizing` gets `accentBar: 4`, the width in pixels of an area's accent edge.
   The header comment in `tokens.ts` changes from "UX/Frontend Guild default"
   to the Quest Brief's "Look" deviation, and points to this Brief.
2. **`borderStrong` for boundaries.** Every boundary listed in Context
   switches from `colors.textMuted` to `colors.borderStrong`, and the
   `secondaryButtonStyle` comment is updated to match. `unavailableButtonStyle`
   keeps `colors.border`, because inactive controls are exempt from WCAG
   1.4.11. The `Done` pill in `SessionExerciseSection.tsx` keeps its
   `colors.text` border.
3. **Area accents on Home's main nav.** Each link in `<nav aria-label="Main">`
   becomes a full-width row:
   - background `colors.surface`, radius `radius.surface`;
   - a left edge `sizing.accentBar` px wide in its area accent;
   - text in `colors.text`, at least `sizing.touchTarget` tall;
   - `spacing.sm` between rows.

   The mapping is `/workouts` → `accentWorkouts`, `/exercises` →
   `accentExercises`, `/history` → `accentHistory`, `/settings` →
   `accentSettings`. The link order, labels and `href`s stay the same.
4. **Area accents on page titles.** The `h1` of each area screen takes its
   area accent as text colour:
   - Workouts: `/workouts`, `/workouts/new`, `/workouts/edit` and the
     session screens (`SessionScreen`, both titles, and `SessionEditorView`),
     because a session runs a workout;
   - Exercises: `/exercises`, `/exercises/new`, `/exercises/edit`;
   - History: `/history`, `/history/entry`;
   - Settings: `/settings`.

   The `h1`s on Home (`storva`), not-found and `DatabaseBlockedMessage`
   stay in `colors.text`. Titles keep their wording and level.
5. **Docs.**
   - In `docs/conformance.md`, row 10 and note 10 are marked resolved by this
     feature.
   - `docs/accessibility.md` gets a row for this feature's Lighthouse run.

## Out of scope
- Every icon: `ui-icons-navigation` (adds `lucide-react` and the pencil) and
  `ui-icons-actions-lists`.
- Accents on `ScreenNav` links, list items, buttons or badges. Badges are
  `workouts-exercise-badges`, which reuses the `accent*` tokens.
- `session-current-exercise-focus`, `session-edit-on-demand`,
  `session-scroll-to-next-exercise` and `home-workout-exercise-count`.
- A light theme or a theme switch.
- New `danger`, `success` or `warning` values.
- The app icon and other PWA image assets.
- Hover/pressed styles and animations.
- Any change to text, roles, accessible names, focus order or behaviour.
- Edits to `guilds/` (the Guild's table of failing pairs describes its own
  defaults).

## Acceptance criteria
1. **Token values.** A unit test on `styles/tokens.ts` checks that `colors`
   has exactly the fourteen keys and values in Scope item 1 (no other keys),
   and that `sizing.accentBar` is `4`.
2. **Contrast, checked by a unit test** with the WCAG 2 relative-luminance
   formula (the same one `UpdateBanner.test.tsx` uses), each ratio at or above
   its floor:
   - `text` and `textMuted` on `background` and on `surface`: ≥ 4.5;
   - each of the four `accent*` tokens on `background` and on `surface`:
     ≥ 4.5;
   - `text` on `primary`: ≥ 4.5;
   - `text` on `danger`: ≥ 4.5;
   - `borderStrong` against `background` and against `surface`: ≥ 3.

   If a value is changed at the Checkpoint, this test still applies.
3. **Changes `pwa-offline-shell`, `exercise-management`, `workout-management`
   and `workout-session` styling (boundary colour only).** Rendered:
   - a secondary button and a text input (any screen);
   - the `ConfirmDialog` panel;
   - both bordered elements of `ExercisePicker`;
   - the `UpdateBanner` and its bordered button;
   - the `SessionSetRow` divider.

   Each reports a border colour equal to `colors.borderStrong`. A search of
   `app/`, `components/` and `styles/` finds no `textMuted` used in a
   `border*` property.
4. **Home main nav.**
   - Rendering `/` gives the four links `Workouts`, `Exercises`, `History`,
     `Settings` in that order, with unchanged `href`s.
   - Each has background `colors.surface`, a left border of
     `sizing.accentBar` px in the accent from Scope item 3, text colour
     `colors.text`, and a height of at least `sizing.touchTarget`.
   - `getByRole("link", { name })` still finds each link by its label alone.
5. **Page titles.**
   - On each screen in Scope item 4, the `h1` text colour equals its area
     accent. For the session screen, both the title of an in-progress
     workout and the `Workout` title of the no-session state are checked.
   - The `h1` on Home (`storva`) and on not-found stays `colors.text`.
   - Every `h1` keeps the text it has today.
6. **No behaviour or accessibility regression.**
   - `npm test` passes, coverage threshold included.
   - Edits to existing test files are limited to comments and to tests that
     list colour tokens. No assertion on text, role, name, focus or data is
     changed or removed.
   - The axe checks pass.
   - Lighthouse accessibility on the PR's Vercel Preview meets
     `lighthouserc.cjs`, and its score is recorded in `docs/accessibility.md`.
   - `app/manifest.ts` and `app/layout.tsx` still read `colors.background`,
     so `theme_color` becomes `#1c1917` with no code change there.

## Edge cases
- **Long names in titles.** A workout name that wraps in the session `h1`
  keeps `wrapTextStyle`. Only the colour changes.
- **Inactive buttons** (`aria-disabled`) keep `colors.border` and
  `textMuted`. They must not pick up `borderStrong`, so they still look
  inactive.
- **Errors and banners on `surface`.** Error text stays `text` on a `danger`
  fill, and the `UpdateBanner` keeps its 3:1 boundary test (now
  `borderStrong`).
- **An installed PWA with the old theme colour.** Chrome refreshes the
  manifest on its own schedule after the update, so the status-bar colour
  may lag one launch. That is acceptable, and there is no code for it.
- **Unknown area** (Home, not-found, blocked database): neutral `text`,
  never a guessed accent.

## Open questions / assumptions
1. **Confirmed by the developer. Split** into `ui-palette-refresh` (this
   one), `ui-icons-navigation` and `ui-icons-actions-lists`, in that order.
2. **Confirmed by the developer. Direction:**
   - dark-only;
   - warm greys instead of cool;
   - a deep orange primary with text on it at 4.5:1 or more;
   - one accent per area (Workouts, Exercises, History, Settings) on its nav
     entry and headings, which later badges can reuse.
3. **Confirmed by the developer. Icon source `lucide-react`.** Recorded for
   `ui-icons-navigation`; nothing is installed in this slice.
4. **Confirmed by the developer. Quest Brief amendment** ("Look"), made at
   this Checkpoint.
5. **Assumption (Herald), confirm or change at the Checkpoint: the exact hex
   values.**
   - The greys and accents are Tailwind's stone 900/800/700/500/400/100 and
     amber/emerald/sky/violet 400.
   - Herald's hand-computed ratios:
     - `text`: 16.0 on `background`, 13.9 on `surface`;
     - `textMuted`: 6.9 and 6.0;
     - `borderStrong`: 3.6 and 3.2;
     - `text` on `primary`: 4.7;
     - `text` on `danger`: 7.6;
     - accents, lowest first: violet 6.4/5.6, sky 8.2/7.1, green 9.1/7.9,
       amber 10.5/9.1.
   - Criterion 2's test is authoritative, not these numbers.
   - History's sky blue is the one cool hue, chosen for clear separation from
     the other three. Swapping any hue only needs the test to pass.
6. **Assumption (Herald): `primary` as a fill on `surface`** measures about
   2.9:1. That is fine because filled buttons are identified by their label
   text, so WCAG 1.4.11 asks nothing of the fill. `primary` is never used as
   text or as the only boundary.
7. **Assumption (Herald): the session screens count as Workouts.** The
   developer may prefer them neutral.
8. **Shared surfaces.** This feature owns the `accent*` tokens and
   `sizing.accentBar`. Later features reuse them but don't redefine them. A
   feature that needs an accent for a new area adds a token and a criterion-2
   pair. Nothing is stored, so there is no value range or deletion policy.
