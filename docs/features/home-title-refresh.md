# Feature Brief: home-title-refresh

> Status: approved at Herald Checkpoint (2026-12-15).

Written by Herald (Feature Brief Mode) during `/quest-forge home-title-refresh`.
Backlog entry: `docs/feature-backlog.md`, **home-title-refresh**. On 2026-12-14 the developer
asked for a more professional app title on Home and for the description line under it to go,
because that line adds little. This Brief builds on `ui-palette-refresh` (tokens; Home's `h1`
stays neutral) and on `ui-icons-navigation` / `ui-icons-actions-lists` (`components/Icon.tsx`,
the only `lucide-react` importer; icons are decorative).

## Title
Home title refresh: Home's `storva` title gets a small brand mark and a cleaner layout, and the
"Your personal, offline workout tracker." line is removed.

## Context
The Quest Brief's "Look" goal asks for an app that feels "inviting and friendly". Home is the
first screen after launch, and it is the only route Lighthouse CI audits. Today it opens with a
plain 24 px `storva` heading and a muted tagline (`app/page.tsx`, lines 41-53). That is the only
place in the app where the product shows a brand identity.

**What exists today:**
- `h1` "storva": `margin: 0`, `marginBottom: spacing.sm`, `typography.scale["2xl"]` (24/32 px),
  browser-default bold, no colour of its own, so it uses `colors.text` (`ui-palette-refresh`
  criterion 5).
- `p` "Your personal, offline workout tracker." in `colors.textMuted`. Nothing else shows this
  text. The install description (`app/layout.tsx` line 9, `app/manifest.ts` line 8) is a
  separate string: "A personal, offline gym workout tracker."
- Page metadata: Home's title is `storva` (`app/layout.tsx` line 8). Other routes use
  `"<Page> | storva"`. The manifest's `name` and `short_name` are `storva`. The app name is
  lowercase everywhere (Quest Brief, line 4).

**Modules touched:** `app/page.tsx`. `components/Icon.tsx` gets one role name. Tests change in
`app/page.test.tsx`, `components/Icon.test.tsx` and `components/AppShell.test.tsx`. Docs change
in `docs/accessibility.md` and `docs/architecture.md` (section 6, icon count). If `HomePage`
would go over the 50-line `max-lines-per-function` limit, the title can move to a new
`components/HomeTitle.tsx`, which then also goes into `docs/codemap.md`.

## Scope
"More professional" means three things. It does not mean a new name, a new font or new colours.
1. **Brand mark before the wordmark.** Inside the `h1`, before the text, there is a decorative
   square tile:
   - size: the title's line height, `typography.scale["2xl"][1]` (32 px), for both width and
     height;
   - fill: `colors.primary`, with `radius.control` corners;
   - centred in it: `<Icon name="brand" color={colors.text} />` at `sizing.icon` (20 px);
   - the tile itself has `aria-hidden="true"` and does not shrink (`flexShrink: 0`).

   `brand` is a new role name in `Icon`'s union. It maps to lucide's `Activity` (a pulse line,
   which fits the Strava nod). No existing name is renamed or remapped.
2. **Wordmark.** The text stays exactly `storva`, lowercase, the way the brand is written
   everywhere else.
   - Size: `typography.scale["2xl"]`. Weight: bold, as now.
   - No colour of its own, so it stays `colors.text`.
   - The `h1` becomes a row: `display: flex`, `alignItems: center`, `gap: spacing.sm`.
3. **Description removed.** The `p` "Your personal, offline workout tracker." is deleted
   outright, and nothing replaces it. A replacement tagline would repeat what the nav already
   shows and bring back the line the developer just called pointless. To keep the space under
   the title even, the `h1`'s `marginBottom` becomes `spacing.md`. Everything below the title
   (`PersistenceWarning`, `SessionExpiryNoticeMessage`, `HomeSessionSection`, the `Main` nav)
   keeps its order and styling.
4. **Docs.**
   - `docs/accessibility.md`, "Token contrast notes": one bullet for the mark's pairs from
     criterion 4, plus a `PENDING` Lighthouse row for this feature.
   - `docs/architecture.md`, section 6: the icon count ("its 13 icons") becomes the current
     count.

**Shared surfaces.**
- This feature owns Home's title block and the `brand` icon name. A later feature that shows the
  brand elsewhere (for example, the blocked-database screen) reuses `brand` and this tile. It
  does not define a second mark.
- `colors.primary` is still a fill and never a text colour. This tile is a fill.

## Out of scope
- **Renaming or recasing the app.** `Storva`, `STORVA` and CSS `text-transform` are all out.
  Page metadata (`app/layout.tsx` `title`/`applicationName`), every `"<Page> | storva"` title,
  the manifest's `name`/`short_name`, the `DATABASE_NAME`, the blocked-message texts and the
  README stay as they are.
- **The install description** (`app/layout.tsx` line 9, `app/manifest.ts` line 8,
  `package.json` line 5). It is a different string, used when the PWA is installed, and stays.
- **`DatabaseBlockedMessage`'s `h1`** (also `storva`). It stays plain. Matching it is a possible
  follow-up and would need its own criterion.
- **The app icon, favicon and manifest images.** No new file goes under `public/`.
- **New tokens, fonts, font weights, letter-spacing or colours**, and any new dependency.
- **Anything else on Home**: nav rows, the session section, banners and notices. Other `planned`
  entries that touch Home (`workout-archive` for the Start list) own those parts.
- Animation, hover styles and a light theme.

## Acceptance criteria
1. **Description removed.** Rendering `/` shows no element whose text contains
   `Your personal, offline workout tracker.`, and no `p` comes between the `h1` and the next
   section. `components/AppShell.test.tsx` line 162 currently uses that sentence as Home's
   route marker in the "database newer than the code" (`pwa-offline-shell` criterion 18) test.
   It becomes `"Workouts"`, the Home nav label, which the blocked message never shows. It is
   replaced on the same line: that file is in `eslint-suppressions.json`, so its line count
   must not grow. The test still checks that Home's content is absent while the block shows.
2. **One `h1`, same accessible name** (`app/page.tsx`).
   - `getAllByRole("heading", { level: 1 })` has length 1.
   - Its `textContent` and accessible name are exactly `storva`.
   - Its own `style.color` is `""`, so it stays neutral.
   - The existing assertions at `app/page.test.tsx` lines 139-143 and 149-152 pass unchanged.
3. **Brand mark** (`app/page.tsx`).
   - The `h1` contains exactly one `svg`, with class `lucide-activity`, `aria-hidden="true"`,
     no `<title>` and no `aria-label`.
   - The svg sits inside an `aria-hidden="true"` element, which is the `h1`'s first child.
   - That element has: background `colors.primary`; border radius `radius.control`; width and
     height `typography.scale["2xl"][1]`; `flexShrink` `0`.
   - The svg's stroke is `colors.text`, and the `h1`'s `gap` is `spacing.sm`.
   - The `h1`'s `marginBottom` is `spacing.md`.
   - Nothing in the tile is focusable: `tab` from the top of the page reaches the first link
     first.
4. **Contrast**, checked by a unit test with `contrastRatio` from `testing/colors.ts`:
   - `colors.text` on `colors.background` ≥ 4.5 (the wordmark);
   - `colors.text` on `colors.primary` ≥ 3 (the icon on its tile; it is about 4.7);
   - `colors.primary` on `colors.background` ≥ 3 (the tile's edge; Herald estimates about 3.4).

   The mark is decorative, but it still has to meet the non-text floor.
5. **Icon role name** (`components/Icon.tsx`).
   - `IconName` gains `brand`, which maps to lucide's `Activity`.
   - This changes `ui-icons-actions-lists` criterion 1's count, so in `components/Icon.test.tsx`:
     - `["brand", "lucide-activity"]` is appended to `ICON_CLASSES` (lines 13-29);
     - `15` becomes `16` at lines 168, 169, 170, 186 and 191 (test names and values);
     - the comment at lines 11-12 is updated.
   - What stays asserted: the original seven pairs (lines 174-184), the per-name decorative,
     size and colour checks (which now also cover `brand`), and distinctness.
   - `lucide-react` is still imported only by `components/Icon.tsx`, with named imports.
6. **No regression.**
   - `npm test` (coverage threshold included), `npm run typecheck` and `npm run lint` pass.
   - The Home axe checks (`app/page.test.tsx` lines 263 and 273) pass.
   - `eslint-suppressions.json` gets no new entries, and no file listed in it grows in raw line
     count.
   - `npm run build` succeeds. The precache still includes every route it did before. Each
     route's gzipped chunk growth is at most 1 kB, and the PR description gives the table.
   - Lighthouse accessibility on the PR Preview meets `lighthouserc.cjs`, and the score is
     recorded in `docs/accessibility.md`. The row stays `PENDING` until a Preview exists.

## Edge cases
- **320 CSS px and large system font.** The tile is a fixed 32 px and must not shrink. The
  wordmark is one short word, so the row does not wrap. With a larger font, the tile stays
  vertically centred on the text (`alignItems: center`) and never overlaps it.
- **Before hydration.** Lucide icons render after hydration (`docs/architecture.md`,
  section 6). The tile is plain markup with a fixed size, so it is in the prerendered HTML and
  the title does not shift when the icon appears. The icon fills an already-sized box.
- **Database blocked.** `AppShell` replaces Home with `DatabaseBlockedMessage`, whose own `h1`
  `storva` is unchanged. There is still exactly one `h1` on the screen.
- **Persistence warning or session-expiry notice showing.** These now sit right under the title
  with `spacing.md` above them. Their own spacing is unchanged.
- **Screen readers.** The heading is announced as "storva, heading level 1". The mark adds
  nothing, because the tile and the svg are both hidden.
- **Windows High Contrast / forced colours.** The tile's fill can disappear, and the icon then
  follows the system text colour. That is acceptable for a decorative mark, and there is no
  code for it.

## Open questions / assumptions
1. **Assumption (Herald), confirm or change: the treatment is A, mark tile + lowercase
   wordmark.** Alternatives set aside:
   - **B. `Storva` capitalized, with the same mark.** This changes the `h1` text, the tests at
     `app/page.test.tsx` 141 and 152, and arguably the metadata, the manifest and
     `DatabaseBlockedMessage` too, for consistency. It is larger and would recase the brand the
     Quest Brief writes in lowercase.
   - **C. Wordmark only, no mark.** Just remove the tagline and tidy the spacing. It is the
     smallest option, with no `Icon` change, but it is barely different from today.
   - **Uppercase through CSS `text-transform`** was rejected: some screen readers spell out
     uppercase letters one by one.
2. **Assumption (Herald): the mark icon is lucide `Activity`** under a new `brand` role name.
   Alternatives:
   - `Dumbbell`, reusing `exercises`: no `Icon` change, but it mixes up the brand with the
     Exercises area;
   - `Zap` or `TrendingUp`.
3. **Assumption (Herald): the tile is a `colors.primary` fill with a `colors.text` icon.**
   - Alternative 1: no tile, with the icon in `colors.text` (lower contrast risk, less
     brand-like).
   - Alternative 2: the icon in an area accent. This was rejected because Home is neutral
     (`ui-palette-refresh`, "Unknown area").
   - `primary` on `background` is about 3.4:1 by Herald's estimate. Criterion 4's test is
     authoritative.
4. **Assumption (Herald): nothing replaces the description.** The alternative is a short
   tagline. It was set aside for the reason in Scope item 3.
5. **Assumption (Herald): the app name's casing changes nowhere else.** Metadata, manifest,
   blocked message and README all stay `storva`.
6. **Assumption (Herald): `DatabaseBlockedMessage`'s `h1` keeps its current plain look.** The
   alternative is to give it the same mark in this feature, which adds one criterion and touches
   a component listed in `eslint-suppressions.json` (`max-lines-per-function`).
7. **Size check.** This is one Artificer pass: 6 criteria, no new `/lib` module, screen or
   route, and nothing in it ships on its own. No split is proposed.
