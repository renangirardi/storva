## Proposal: A fixed or sticky bar reserves its space and sets scroll padding
- **Guild**: UX/Frontend, "Accessibility baseline (WCAG AA)"
- **Logged by**: Herald, `/quest-forge rest-timer` (storva), Feature Brief
  `docs/features/rest-timer-countdown.md`
- **Context**: The developer asked for a rest timer bar always visible at the bottom of the
  session screen. A `position: fixed` bar covers the last content unless the page reserves its
  height, and covers a focused control, or the target of a `scrollIntoView` with
  `block: "nearest"`, unless the scroll container's `scroll-padding` matches it (WCAG 2.4.11,
  Focus Not Obscured). No Guild says this; the Brief had to decide it from scratch.
- **Proposed rule**: An element fixed or sticky to a viewport edge (1) takes its size from one
  constant, (2) has the page reserve that size plus the matching `env(safe-area-inset-*)` as
  padding, (3) sets the same value as `scroll-padding-<edge>` on the scrolling element while it
  is shown, and (4) is checked at 320 px wide with its longest content.
- **Evidence**: storva, 2026-12-16, `rest-timer-countdown` (Scope item 8, criterion 5).
- **Generalization test**: Yes. Any web Quest with a fixed header, bottom navigation, cookie
  bar or player bar hits the same covered-content and obscured-focus problems.
- **Status**: accepted — guildhall 0.1.51 (2026-12-20). Merged with
  `2026-12-15-sticky-bars-reserve-scroll-padding.md` into UX/Frontend "Fixed and sticky bars".
