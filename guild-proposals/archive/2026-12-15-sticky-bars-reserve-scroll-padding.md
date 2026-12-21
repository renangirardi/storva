## Proposal: Sticky bars reserve scroll padding so focus is never covered
- **Guild**: UX/Frontend, "Accessibility baseline (WCAG AA)"
- **Logged by**: Herald, `/quest-forge session-progress-bar` (storva)
- **Gap**: The baseline does not mention sticky or fixed elements. A bar pinned to the top
  (or bottom) of the viewport covers whatever `scrollIntoView({ block: "start" })`, keyboard
  focus or a "reveal and focus" helper brings to that edge, which fails WCAG 2.2 SC 2.4.11
  (Focus Not Obscured, Minimum, AA). Nothing in the Guilds prompts a Brief or a review to check
  it, and jsdom tests cannot see the overlap.
- **Proposed rule**: Any `position: sticky` or `position: fixed` element that stays over page
  content has a fixed height from tokens (no text that grows with font size, or a documented
  maximum), and while it is shown the scroll container gets `scroll-padding-top` (or `-bottom`)
  of at least that height. The Feature Brief states both values as a testable criterion, and a
  manual spot-check confirms focus is not covered at 320 CSS px.
- **Evidence**: storva, 2026-12-15: `session-progress-bar` Brief (Scope 3-4, criteria 11 and
  16); the existing scroll-to-next-exercise behaviour would have landed headings under the bar.
- **Generalization test**: Yes. Sticky headers, toolbars, progress bars and banners are common
  in any web or mobile-web Quest, and the overlap appears the first time one is added to a
  screen that scrolls or moves focus programmatically.
- **Status**: accepted — guildhall 0.1.51 (2026-12-20). Merged with
  `2026-12-16-fixed-bars-reserve-space-and-scroll-padding.md` into UX/Frontend "Fixed and
  sticky bars".
