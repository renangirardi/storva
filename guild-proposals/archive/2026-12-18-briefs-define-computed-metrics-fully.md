## Proposal: A Brief that shows a computed figure defines it fully, with a worked example

**Guild**: Product/Ideation, "Feature Brief format — Feature Brief Mode's output" (item 5,
Acceptance criteria)

**Context**: `/quest-forge progress-dashboard` (storva) shows how often the user trains, per
muscle group. The backlog line ("how often the user trains ... per muscle group") allowed
several different figures: sets or workouts, which period, which timestamp dates a workout
(an expired session's `finishedAt` can be days after `startedAt`), what an exercise linked to
two groups or to none contributes, and how a per-week average is rounded. Each choice changes
the numbers, and none could be checked by a test until all were fixed in the Brief.

**Proposed rule**: A Feature Brief that displays or stores a computed figure (count, average,
percentage, total, trend) states, for each figure:
1. the formula, in words or symbols;
2. the window or population: start and end, which timestamp is used, whether each end is
   inclusive, and whether it follows local time or fixed milliseconds;
3. what is included and excluded (unfinished, deleted, unreadable or unlinked records), and
   whether the excluded part is shown to the user;
4. rounding and display format: decimals, the rule for halves, units, zero;
5. one worked example: a small stored dataset and the exact expected output, with at least one
   record on each boundary and one excluded record. Acceptance criteria test that example.

**Evidence**: storva, `/quest-forge progress-dashboard`, 2026-12-18
(`docs/features/progress-dashboard.md`, Scope item 1 and the worked example).

**Generalization test**: any Quest with a dashboard, report, invoice total, score or
statistic faces the same choices; leaving any of the five unstated lets the implementer pick
silently, and a test written afterwards only freezes that pick. The rule does not depend on
storva's data or scale.

**Status**: accepted — guildhall 0.1.52 (2026-12-20).
