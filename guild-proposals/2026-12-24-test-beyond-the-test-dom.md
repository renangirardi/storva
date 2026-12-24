## Proposal: An input the test DOM cannot hold is tested outside it

**Guild**: Testing/QA
**Context**: in jsdom, a binary IndexedDB key is refused by `fake-indexeddb`, so a criterion
naming such a key looked testable only in a real browser. The same data-layer test passes in
the runner's `node` environment, set for that file alone.
**Proposed rule**: before a case is reported as untestable in the simulated DOM, test its
layer in an environment without the DOM, and check what only the DOM layer adds in a real
browser.
**Evidence**: storva, `/quest-forge unreadable-session-records`, 2026-12-24.
**Generalization test**: any suite that runs on a simulated DOM can meet values it does not
represent as a browser does, whatever its domain.
**Status**: open
