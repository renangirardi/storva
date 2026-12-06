# Feature Brief: ui-icons-navigation

> Status: approved at Herald Checkpoint (2026-12-05).
>
> Amended 2026-12-05 at Artificer's Checkpoint, by the developer's decision (option a).
> Artificer measured +11,317 B of gzipped JS in total. `lucide-react` 1.x marks its base
> `Icon` and `context` as "use client", and Turbopack copies that base (about 1 kB gzip)
> into each of 11 route chunks. No icon path data ships as client JS, so tree-shaking works.
> The developer accepted the cost. Criterion 5 now sets a per-route budget instead of the
> 5 kB total, and the dependency justification (Scope item 1) and assumption 8 were
> corrected to match.

Written by Herald (Feature Brief Mode) during `/quest-forge ui-icons-navigation`. It is the
second of the three slices `ui-visual-refresh` was split into. Backlog entry:
`docs/feature-backlog.md`, **ui-icons-navigation**. The developer made these decisions at the
split Checkpoint: the icon source (`lucide-react`); icons are decorative and hidden from
assistive tech; one shared icon component that includes a pencil; icons on Home's main nav and
on `ScreenNav`; no icons on action buttons or list items. They are recorded under "Open
questions / assumptions".

## Title
Navigation icons: add `lucide-react` and one shared icon component, and show icons on Home's
main nav and on the screen nav links. Only the look changes; behaviour stays the same.

## Context
The Quest Brief's "Look" paragraph asks for an app that feels "inviting and friendly".
`ui-palette-refresh` gave each area an accent colour. This slice adds an icon to each
navigation link, so the areas are easier to tell apart at a glance.

**What exists today:**
- No icon library is installed, and the app has no SVG icons. `package.json` has seven runtime
  dependencies.
- Home's `<nav aria-label="Main">` (`app/page.tsx`) shows four rows (`Workouts`, `Exercises`,
  `History`, `Settings`). Each is styled with `areaNavLinkStyle(accent)` from
  `styles/controls.ts`: `display: flex`, `alignItems: center`, a `surface` background and a left
  edge in the area accent (`colors.accent*`).
- `components/ScreenNav.tsx` shows the links at the top of nine screens: `Home` alone, or `Home`
  plus `Back to exercises`, `Back to workouts` or `Back to history`. It uses `navLinkStyle`
  (`inline-flex`, `alignItems: center`, `colors.text`). It has no unit test of its own; the page
  tests cover it.
- `/settings` (`app/settings/page.tsx`) does not use `ScreenNav`. Its `<nav aria-label="Main">`
  has an inline-styled `Home` link that looks the same as `navLinkStyle`.
- Page tests read link `textContent` and find links with
  `getByRole("link", { name })` (for example, `app/page.test.tsx`).
- The service worker (Serwist, `serwist.config.mjs`) precaches the build output under
  `.next/`. Code that ships in the JS bundle is therefore available offline with no change to
  the service worker.

Modules likely touched (`docs/codemap.md`):
- `components/` (new `Icon.tsx`, plus `ScreenNav.tsx`);
- `styles/` (`tokens.ts`, maybe `controls.ts`);
- `app/page.tsx` and `app/settings/page.tsx`;
- `package.json` and `package-lock.json`;
- `docs/architecture.md`, `docs/codemap.md` and `docs/accessibility.md`.

## Scope
1. **Add `lucide-react` as a runtime dependency.** Use the latest stable version at install time.
   Record this justification in `docs/architecture.md`, under "New dependencies" (section 6):
   "`lucide-react` provides tree-shakable SVG icons as React components that render as inline
   SVG in the HTML; only lucide's small client base (about 1 kB gzip per route, inside the
   precached JS) ships as JS, with no icon font, no image asset, no network request and no
   hand-drawn SVG paths to maintain."
2. **One shared icon component, `components/Icon.tsx`.**
   - It is the only file that imports `lucide-react`. It uses named imports only: no namespace
     import, and no `lucide-react/dynamic` or `dynamicIconImports`. This keeps unused icons out
     of the bundle.
   - It takes a `name` prop whose type is a closed union of role names, not lucide names. A name
     outside the union fails `npm run typecheck`. This slice's set:

     | `name` | lucide icon | used by |
     |---|---|---|
     | `home` | `House` | `ScreenNav` / Settings `Home` link |
     | `back` | `ArrowLeft` | `ScreenNav` `Back to …` links |
     | `workouts` | `ClipboardList` | Home nav, Workouts |
     | `exercises` | `Dumbbell` | Home nav, Exercises |
     | `history` | `History` | Home nav, History |
     | `settings` | `Settings` | Home nav, Settings |
     | `edit` | `Pencil` | nothing yet; reserved for `session-edit-on-demand` |

   - It always renders decoratively: `aria-hidden="true"`, no `<title>`, no accessible name, and
     it is not focusable. The component offers no prop that makes an icon meaningful.
   - Its size is the new token `sizing.icon` (`20`, in pixels) for both width and height. The
     stroke width stays lucide's default.
   - Its colour defaults to `currentColor`, so it follows the link's text colour. An optional
     `color` prop overrides it. Callers pass only `colors.*` values.
   - It does not shrink in a flex row (`flexShrink: 0`).
3. **Icons on Home's main nav.** Each of the four rows shows its area icon before the label,
   with `spacing.sm` between them:
   - `Workouts` uses `workouts` in `colors.accentWorkouts`;
   - `Exercises` uses `exercises` in `colors.accentExercises`;
   - `History` uses `history` in `colors.accentHistory`;
   - `Settings` uses `settings` in `colors.accentSettings`.

   The label stays `colors.text`. The row keeps everything `ui-palette-refresh` criterion 4
   defines: surface, accent edge, height, order, labels and `href`s.
4. **Icons on the screen nav.**
   - In `ScreenNav`, the link to `/` shows `home` and each `Back to …` link shows `back`. The
     icon comes before the label with `spacing.sm` between them, in `currentColor`
     (`colors.text`). Labels, `href`s, order and the wrapping layout stay the same.
   - `/settings` switches its inline `Home` link to `ScreenNav` with
     `[{ href: "/", label: "Home" }]`, so it gets the same icon. It looks the same apart from
     the icon, because both styles are `inline-flex`, centred, `sizing.touchTarget` tall and
     `colors.text`.
5. **Docs.**
   - `docs/codemap.md` lists `components/Icon.tsx` under "(shared)".
   - `docs/accessibility.md` gets a `PENDING` row for this feature's Lighthouse run.
   - The PR description records the bundle-size measurement from criterion 5.

## Out of scope
- Icons on action buttons (Start, Save, Add, Delete, Finish and the like) and on exercise,
  workout and history list items. They belong to `ui-icons-actions-lists`, which adds its names
  to the `Icon` union.
- Any other link that sits outside `ScreenNav` and Home's nav. That includes `SessionScreen`'s
  bottom `Home` link, `WorkoutSavedLinks`, the history list links and not-found's `Home` link.
  They go to `ui-icons-actions-lists` or stay as they are.
- Using the pencil. `session-edit-on-demand` owns the edit button and its accessible name. This
  slice only makes `edit` available.
- Meaningful icons, meaning icon-only controls with an accessible name. The first feature that
  needs one adds that variant together with its own accessibility criteria.
- Accent colours on `ScreenNav` links or icons.
- The app icon, the manifest icons, the favicon and other PWA image assets.
- Hover or pressed styles, and animations.
- Any change to text, roles, accessible names, focus order or behaviour.
- New `accent*` tokens, or changes to colour values (owned by `ui-palette-refresh`).

## Acceptance criteria
1. **Dependency and import boundary.**
   - `package.json` lists `lucide-react` under `dependencies`.
   - `docs/architecture.md` section 6 has the justification sentence from Scope item 1.
   - A unit test reads every `.ts`/`.tsx` file under `app/`, `components/`, `hooks/`, `lib/`
     and `styles/`. It checks that `lucide-react` is imported only in `components/Icon.tsx`,
     and that the file has neither `import *` from it nor `lucide-react/dynamic`.
   - CI's `npm audit` job passes at its existing threshold.
2. **The `Icon` component**, unit-tested for each of the seven names in Scope item 2:
   - It renders exactly one `svg` whose class list contains the lucide class of the mapped icon
     (for example, `lucide-pencil` for `edit`, `lucide-house` for `home`).
   - The `svg` has `aria-hidden="true"`, no `<title>` child and no `aria-label`, and is not
     tabbable.
   - Its `width` and `height` equal `sizing.icon`, and `sizing.icon` is `20`.
   - Without `color` its stroke is `currentColor`. With `color={colors.accentHistory}` the
     stroke is that value.
   - A `vitest-axe` check of a link that contains an `Icon` and a text label passes.
3. **Home main nav** (`app/page.tsx`).
   - Each of the four links contains exactly one icon `svg`. It comes before the label text and
     has the lucide class and accent colour from Scope item 3.
   - Each link's `textContent` and accessible name are still exactly its label.
   - Every assertion in `ui-palette-refresh` criterion 4 still passes unchanged.
4. **Screen nav.**
   - On each of the nine screens that render `ScreenNav`, and on `/settings`, the `Home` link
     contains one `lucide-house` `svg`. Every `Back to …` link contains one `lucide-arrow-left`
     `svg`.
   - Each icon is `aria-hidden="true"` and comes before the label.
   - Each link's `textContent`, accessible name, `href` and order are unchanged.
   - `/settings` still has exactly one `navigation` named `Main`, containing one link named
     `Home` with `href="/"`.
5. **Offline and bundle size.**
   - `npm run build` succeeds, and the service worker's precache manifest still includes every
     route it included before.
   - The build adds no file under `public/` and loads no font or image for icons.
   - Per-route budget (amended 2026-12-05). After `next build`, for each route, the gzipped
     size of its route chunk(s) under `.next/static/chunks/` is compared before and after
     this change. Each route grows by at most 2 kB. The PR description gives the per-route
     table and the total growth of `.next/static/chunks/**/*.js`, gzipped.
   - No icon ships as client JS. A search of the built `.next/static/chunks/**/*.js` finds
     none of the seven icons' lucide class names (`lucide-house`, `lucide-arrow-left`,
     `lucide-clipboard-list`, `lucide-dumbbell`, `lucide-history`, `lucide-settings`,
     `lucide-pencil`) and no other lucide icon module. Only lucide's base `Icon` and
     `context` may appear. This is the check that catches a broken tree-shake.
6. **No behaviour or accessibility regression.**
   - `npm test` passes, including the coverage threshold. `npm run typecheck` and
     `npm run lint` pass.
   - Edits to existing test files are additions only. No assertion on text, role, name, focus,
     style or data is changed or removed.
   - The existing axe checks pass.
   - Lighthouse accessibility on the PR's Vercel Preview meets `lighthouserc.cjs`, and the score
     is recorded in `docs/accessibility.md`. This can only be measured once a PR Preview exists;
     until then the row stays `PENDING`.

## Edge cases
- **Narrow screens (320 CSS px) and long labels.** In `ScreenNav`, `Back to exercises` can wrap
  onto a second row of links. The icon must stay `sizing.icon` wide, so it does not shrink, and
  sit on the same line as the first word of its label. The link must keep at least
  `sizing.touchTarget` height.
- **Large system font size.** The icon is a fixed `sizing.icon` px while the label grows. The row
  must stay centred (`alignItems: center`), and the icon must not overlap the text.
- **`textContent` in tests.** Lucide's `svg` holds only shapes, no text nodes. If a future lucide
  version adds a `<title>` or text, criteria 2 to 4 fail, and they should.
- **Lucide adding `aria-hidden` by itself.** Some lucide-react versions set `aria-hidden`
  automatically. `Icon` sets it explicitly anyway, so a library change cannot expose the icons.
- **An installed PWA updating.** The icons ship in the new JS chunks, which Serwist precaches on
  the next online launch. Until the update activates, the old version shows no icons. That is
  acceptable, and there is no code for it.
- **Unknown or future names.** `ui-icons-actions-lists` and `session-edit-on-demand` add names to
  the union. They must not rename or remap the seven names defined here.

## Open questions / assumptions
1. **Confirmed by the developer. Icon source `lucide-react`**, at the `ui-visual-refresh`
   split Checkpoint (2026-12-05).
2. **Confirmed by the developer. Icons are decorative** (`aria-hidden`). Accessible names, and
   the tests that check them, stay unchanged.
3. **Confirmed by the developer. Slice boundary.** This slice covers the icon source, one shared
   component with a pencil, Home's nav and `ScreenNav`. Action buttons and list items belong to
   `ui-icons-actions-lists`.
4. **Assumption (Herald): the icon chosen for each role** (Scope item 2 table).
   - Workouts uses `ClipboardList`, a plan of exercises. The alternatives set aside were
     `ListChecks` and `CalendarCheck`.
   - Exercises uses `Dumbbell`. The alternative set aside was `Activity`.
   - History uses `History`. The alternatives set aside were `CalendarDays` and `Clock`.
   - The developer may swap any of them; only the table and criterion 2's classes change.
5. **Assumption (Herald): the icon colour.**
   - On Home, icons use the area accent and labels stay `colors.text`. Each accent is already
     tested at 4.5:1 or more on `surface`, so the icons are clearly visible even though they are
     decorative.
   - On `ScreenNav`, icons use `currentColor`, because `ui-palette-refresh` kept accents off
     `ScreenNav`. The alternative set aside was the screen's area accent.
6. **Assumption (Herald): `sizing.icon` = 20 px.** It sits next to 16 px body text (`md`, 24 px
   line height) inside a 48 px row. The alternative set aside was 24 px (lucide's default).
7. **Assumption (Herald): `/settings` moves to `ScreenNav`.** Without this, Settings would be the
   only area screen whose `Home` link has no icon. The alternative is to leave it until
   `ui-icons-actions-lists`.
8. **Confirmed by the developer (amended 2026-12-05, Artificer's Checkpoint, option a):
   the per-route budget** in criterion 5. The original 5 kB total was a Herald assumption,
   and the measured total was +11,317 B. Lucide's "use client" base (about 1 kB gzip) is
   copied into each of 11 route chunks, while the icons themselves render into HTML/RSC.
   The 2 kB per-route cap allows that base plus headroom. The "no icon ships as client JS"
   check, not the size cap, catches a broken tree-shake (a full barrel import costs
   hundreds of kB).
9. **Shared surfaces.** This feature owns `components/Icon.tsx`, its role-name union and
   `sizing.icon`. `ui-icons-actions-lists` and `session-edit-on-demand` add names but don't
   remap the existing seven (Edge cases). The contract `session-edit-on-demand` relies on is
   `<Icon name="edit" />`, which renders lucide's `Pencil`. Accessible names stay with the
   control that contains the icon. Nothing is stored, so there is no value range or deletion
   policy.
