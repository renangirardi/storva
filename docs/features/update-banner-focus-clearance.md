# Feature Brief: update-banner-focus-clearance

> Status: approved by the developer at the Herald Checkpoint, 2026-12-25, with every recommended
> default.

Written by Herald (Feature Brief Mode), 2026-12-25. Backlog entry: `docs/feature-backlog.md`,
**update-banner-focus-clearance**. It also resolves row 45 of `docs/conformance.md`.

## Title
The update banner never hides the focused control.

## Context
New versions reach the phone through the update banner (Quest Brief, Scope), which floats over the
bottom of every screen until `Reload` or `Later`. A control can be focused underneath it, where the
user can't see it (WCAG 2.4.11; UX/Frontend Guild, "Fixed and sticky bars").

**Confirmed in a browser** (2026-12-25, `main` 5a5b16d, production build, headless Chromium, real
waiting service worker; 9 screens at 320x640, 360x640, 412x800, 320x256 and 768x900):
- Of 1470 focus stops outside the banner, 100 were fully covered and 257 partly. All 9 screens were
  affected at one size or more, mostly with Tab. With Shift+Tab it happened only at 320x256, partly.
- Chromium doesn't scroll for a control that is inside the viewport, even under the banner.
- With `scroll-padding-bottom` on the root at the banner's height + 32 px, none of 1470 was covered.
  That result holds for + 32 px only: smaller values were tried on one field, not on all screens.
- If the banner arrives while a field has focus, nothing scrolls. On `/exercises/new` at 360x640,
  `Rest (seconds)` (y 556-604) was fully covered by the banner (top at 510).
- The banner is 114 px high at 320, 360 and 412 px wide, 82 px at 768 and 138 px at 280. With its
  text forced larger at 320 px wide, it is 162 px at 1.5x and 238 px at 2x.

**Not tested:** a physical Android device, the soft keyboard, Firefox, Safari, TalkBack. `/history`,
`/history/entry` and `/progress` were not among the 9 screens.

**Read in the code, not reproduced:** `RestTimerBar` sets the same root property while mounted and
removes it on unmount. The banner is hidden during a session, but when one is finished or discarded
it may appear before the bar unmounts, and the bar's cleanup would then erase the banner's value.

Modules it touches (`docs/codemap.md`): `components/` (`UpdateBanner`, `RestTimerBar`), `hooks/` and
`lib/platform/`. No store, route, text, token or dependency changes.

## Scope
1. **Reserved space.** While the banner is shown, the root element's `scroll-padding-bottom` is the
   banner's border-box height, rounded up to a whole pixel, plus 32 px (2 x `spacing.md`): the 16 px
   the banner floats above the bottom edge, and a 16 px gap above it. So the browser stops a
   focused control clear of the banner.
2. **It follows the real height**, measured (question 1), whenever that changes: the buttons or text
   wrap, the window is resized or rotated, or the text gets larger.
3. **It goes away with the banner:** on `Later`, when a session starts, or on any other unmount.
4. **The banner arrives over the focused control** (question 2). Once the space is reserved, if the
   focused control overlaps the banner, even partly, it is scrolled just clear, once.
   - Focus doesn't move. The scroll uses `preferredScrollBehavior()`: smooth, or instant with
     reduced motion.
   - Nothing scrolls if nothing has focus, the focused control doesn't overlap the banner, or it is
     inside an open modal dialog.
5. **Two owners, one property.** The banner and the rest timer bar each add and remove only their
   own value. When either leaves, in any order, the other's stays. With neither, the property is
   absent. While both are mounted, which is brief, either value may apply. The bar's value
   doesn't change.

The banner is sticky, so it already takes its own space at the end of the page: the Guild's content
padding (rule 2) needs no change.

**Documents changed with the code** (Artificer): `docs/conformance.md` row 45 becomes `done`, with
the measured height noted as a deviation from rule 1; `docs/codemap.md` names the new files; the
existing `PENDING` update banner row in `docs/accessibility.md` gets the checks of criterion 6.

## Out of scope
- The banner's look, position, text, buttons, and when it is shown (`pwa-offline-shell`).
- The rest timer bar's size, look and content padding (`rest-timer-countdown`), and
  `scroll-padding-top` on `/session` (`session-progress-bar`).
- **Focus after `Later`** (question 4).
- `test-colour-helpers-shared` owns the colour helpers in `UpdateBanner.test.tsx`.
- Content that is under the banner but not focused: the user can scroll, as today.
- Adding Playwright or the check scripts to the repository.

## Acceptance criteria
jsdom has no layout, so unit tests supply the banner's and the control's sizes and trigger the size
change themselves. They prove the wiring; only the browser checks prove that nothing is covered.

| Checked by | Criteria |
| --- | --- |
| Unit tests (permanent) | 2, 3, 4, 5 |
| Real browser, saved script, before review | 1, and the browser part of 2 and 3 |
| By hand on the Android phone, before or after shipping | 6 |

1. **Tabbing never leaves a control covered.** On a production build with the real banner, the saved
   check, *with its own trial padding off*, finds 0 fully and 0 partly covered stops on the same 9
   screens and 5 sizes, with Tab and Shift+Tab. The total number of stops is reported next to 1470.
2. **The space follows the banner.**
   - Unit: with a banner height of 114, the root's `scroll-padding-bottom` is `146px`; when the
     height changes to 238 it becomes `270px`, and at 82 it becomes `114px`. A height of 113.4 gives
     `146px`. After `Later`, after a session starts, and after unmount, the property is absent and
     the size is no longer observed.
   - Browser: with the banner shown, resizing from 768x900 to 320x640, and then forcing its text to
     2x, each leave the property at the new height + 32 px. Tabbing through `/exercises/new` in
     both states covers no control.
3. **Arrival over the focused control.**
   - Unit: when the banner appears over the focused field, fully or partly, that field gets one
     `scrollIntoView` with `block: "nearest"`, after the space is reserved. Its `behavior` is
     `smooth`, or `auto` with reduced motion. The field is still `document.activeElement`.
   - Unit: there is no scroll when focus is on `<body>`, the field ends above the banner, or the
     field is in an open modal dialog. Later height changes don't scroll either.
   - Browser: in the reproduced case (`/exercises/new`, 360x640, `Rest (seconds)` focused), the
     field ends above the banner's top once scrolling stops, and still has focus.
4. **Neither owner erases the other.** With the banner and the rest timer bar both mounted, the
   property is never absent. Unmounting the bar first leaves the banner's value; unmounting the
   banner first leaves `REST_TIMER_RESERVED_SPACE`; both hold whichever mounted first. Replacing the
   bar with the banner in one render, and the reverse, leaves the value of the one shown. After both
   leave, the property is absent.
5. **Nothing else changes.**
   - Every existing test passes with no changed assertion. That includes the banner's text, buttons,
     border and `axe` checks, the bar's scroll padding, and, with the database blocked, the banner
     showing and `Reload` activating the update (`AppShell.test.tsx`, 216-252).
   - New test: with the database blocked, the space is reserved while the banner shows, and `Later`
     hides the banner and removes it.
   - In an environment without `ResizeObserver`, such as jsdom, the banner still renders and works.
6. **Manual, on the Android phone.** With the banner shown on `/exercises/new`: moving through the
   fields with the soft keyboard's Next key, and with Tab if a hardware keyboard is at hand, leaves
   no focused field under the banner. It also holds with larger text and after rotating. If the
   banner arrives while a field is being filled in, typing goes on in that field. TalkBack still
   reads the banner, and stays on the control it was on when the page scrolls.

If an existing test fails, Artificer reports it instead of changing it.

## Edge cases
- **Finish and discard.** `SessionScreen` keeps the editor, and so the bar, mounted while a session
  is ending. The live query can show the banner in that time. Criterion 4 covers it.
- **Starting a session** is the reverse: the bar may mount before the banner leaves.
- **One render swaps them**, for example when the database closes during a session and an update is
  waiting. A layout effect in one and a passive effect in the other would run in the wrong order.
- **The measured height must include padding and border.** A `ResizeObserver` entry's `contentRect`
  doesn't.
- **Little room left.** At 2x text and 256 px of viewport height, the space (270 px) is larger than
  the screen, so no control can be fully clear (seen in a trial). There is no cap: Tab must still
  move focus, and `Later` gives the screen back.
- **Known gap: the banner arrives while a dialog is open.** On close, focus returns to the button that
  opened the dialog, which can stay partly covered until the next scroll. Reproduced by Warden;
  accepted by the developer and logged as `update-banner-after-dialog`.
- **A focused control taller than the free area** is shown as far as it fits.
- **The user scrolled the focused control off the screen:** the arriving banner doesn't bring it
  back.
- **Other scrolling also respects the space**, such as Page Down and `scrollIntoView`. That is
  intended.
- **Size limit.** `UpdateBanner` is about 50 lines long, the limit per function, so the new logic
  goes in a hook. `hooks/` doesn't import `styles/`: the component passes the 32 px in.

## Open questions / assumptions
The developer chose this entry on 2026-12-25 and approved the recommended answer to each question
below at the Herald Checkpoint the same day.

1. **Measured height, or the constant the Guild asks for?** *Recommended: measured.* Rule 1 wants a
   constant size and no text that grows it. This banner's height went from 82 to 238 px in the
   check, so no constant fits. This is a deviation from rule 1; rule 3 is met. *Alternatives:* a
   constant for the worst case, which takes 270 px of every small screen and still fails with larger
   text; or a banner that can't wrap, which changes its look and cuts its text.
2. **Scroll the focused control clear when the banner arrives?** *Recommended: yes*, once, only if
   it is really covered, without moving focus. *Alternative:* reserve the space only. The page never
   moves by itself, but the field stays hidden until the user scrolls or moves focus. *Also set
   aside:* repeating the check each time the banner grows, for example on rotation, because the page
   could then move several times.
3. **How much extra space?** *Recommended: 32 px*, the only value checked on all 9 screens.
   *Alternative:* 16 px, just the banner's offset, which leaves no gap for the focus outline.
4. **Fix focus after `Later` here?** *Recommended: no*, as a separate backlog entry. `later()` only
   hides the banner, so the button that has focus is removed and nothing moves focus elsewhere. It
   is a real gap, but choosing where focus goes on each screen is a different decision. This was
   read in the code, not reproduced. *Alternative:* add it here, with a target per screen.
5. **Must the phone check (criterion 6) come before shipping?** *Recommended: no*; it stays
   `PENDING` in `docs/accessibility.md`, like the other manual checks. *Alternative:* hold the
   release for it.

Assumptions:
- **Size check: one Artificer pass.** Six criteria, one hook and at most one new `/lib` module. The
  arrival case (scope item 4) could ship on its own, which is one of the Guild's signals for a
  split. It is kept here because it is small and needs the same measurement. *Set aside:* a second
  slice, `update-banner-arrival-scroll`.
- `scrollIntoView` with `block: "nearest"` clears the field on arrival. A trial on 2026-12-25 moved
  `Rest (seconds)` clear of the banner at 360x640 and 320x256. At 320x256 with 2x text it could not:
  the banner fills the screen ("Little room left"). Criterion 3 checks the built feature.
- The check scripts stay in the project files. They replace the git-ignored `public/sw.js` and
  restore it, and need small changes to turn the trial padding off and add the checks of criteria
  2 and 3.
