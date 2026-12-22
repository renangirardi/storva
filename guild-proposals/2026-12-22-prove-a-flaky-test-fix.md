## Proposal: Prove a flaky-test fix by forcing the order

**Guild**: Testing/QA ("Flaky test policy", listed as an open gap)
**Context**: Two tests failed now and then, probably because a DOM wait can end before React runs
passive effects. Repeated runs alone say little when the failure rate is unknown: without the
fix, each test still passed 10 of 10 runs.
**Proposed rule**: A fix for an intermittent test is shown with a temporary, uncommitted probe
that changes timing only (never the code under test or an assertion). Under the same probe the
test fails on the intended assertion without the fix and passes with it. Repeated runs support
that result and don't replace it. A forced failure shows that the race exists and that the fix
closes it; the cause of the original failures stays "likely" unless it was observed. If no probe
can force the failure, the record says so.
**Evidence**: storva, `/quest-forge intermittent-effect-tests`, 2026-12-22. Holding the thread for
5 ms after each zero-delay `setTimeout` made both tests fail 40 of 40 runs without the flush and
pass 40 of 40 with it.
**Generalization test**: any Quest with asynchronous tests can have an order-dependent failure,
whatever its framework; only the probe differs.
**Status**: open
