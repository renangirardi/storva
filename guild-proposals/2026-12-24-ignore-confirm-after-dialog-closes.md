## Proposal: A confirm handler checks that the dialog is still asked for

**Guild**: UX/Frontend
**Context**: a dialog closed by state (another window repaired the record) is closed in an
effect, so its `Delete` button can still be clicked between the render and the effect. The
handler had already dropped what the dialog was opened with, and ran the unguarded delete.
**Proposed rule**: when state can close a confirmation on its own, the confirm handler does
nothing unless that state still says the dialog is open.
**Evidence**: storva, `/quest-forge unreadable-session-records`, 2026-12-24 (found with a
throwaway two-window test in jsdom).
**Generalization test**: any UI that drives a modal from state and closes it in an effect has
the same gap, whatever its domain.
**Status**: open
