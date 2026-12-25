## Proposal: A control that is only busy keeps its look

**Guild**: UX/Frontend
**Context**: "Controls that become unavailable while focused" asks for a muted style in every case.
Its examples are lasting states (a stepper at its bound). A `Save` or `Delete` button is unavailable
only while its own action runs, often for a few milliseconds, so muting it makes each use flicker.
**Proposed rule**: a control that is unavailable only while its own action runs stays focusable, is
announced as disabled and has the guard, but the muted style is optional. If the action can take
long enough to notice, visible progress says so.
**Evidence**: storva, `/quest-forge focus-on-unavailable-controls`, 2026-12-25 (Feature Brief, open
question 1; the developer chose the unchanged look).
**Generalization test**: any UI with a save or delete button has this short busy state, whatever its
domain.
**Status**: open
