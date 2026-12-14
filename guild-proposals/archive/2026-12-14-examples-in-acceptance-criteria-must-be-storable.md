## Proposal: Examples in acceptance criteria must be storable data
- **Guild**: Product/Ideation, "Feature Brief format — Feature Brief Mode's output"
- **Logged by**: Sentinel, `/quest-forge workout-history` (storva)
- **Gap**: A criterion's concrete example used timestamps with UTC offsets, which the
  stored schema refuses (it accepts `Z` only), so the criterion's own record could
  never pass. No rule asks Herald to check examples against the stored data shape.
- **Proposed rule**: Every concrete example in an acceptance criterion is data the
  stored schema accepts; data the schema refuses belongs in an edge case that says so.
- **Evidence**: storva `docs/features/workout-history.md` criterion 27 (before the
  fix), `lib/domain/workoutSession.ts` (`z.iso.datetime()`); Sentinel defect D1.
- **Generalization test**: Yes. Any Quest with persisted data and schema validation.
- **Status**: accepted — guildhall 0.1.44 (2026-12-14).
