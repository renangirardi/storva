## Proposal: A bar whose text can wrap reserves its measured height

**Guild**: UX/Frontend (`interaction-patterns.md`, "Fixed and sticky bars")
**Context**: storva's sticky update banner wraps its text and buttons: 82 to 238 px in a browser,
by width and text size, so no constant fits (rule 1). Its `scroll-padding-bottom` shares the root
with a second bar, whose cleanup would have erased the banner's value.
**Proposed rule**: A bar that can't keep a constant size measures its border-box size, follows it
as it changes, and reserves that. Bars sharing one scroll padding each remove only their own value.
**Evidence**: storva, 2026-12-25, `update-banner-focus-clearance`.
**Generalization test**: Yes. Banners with text and buttons wrap on narrow screens in any web Quest.
**Status**: open
