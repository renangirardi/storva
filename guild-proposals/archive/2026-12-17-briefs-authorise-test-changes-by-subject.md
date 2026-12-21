## Proposal: A Brief authorises test changes by subject, checked in both directions

- **Guild**: Testing/QA, `guilds/testing-qa/regression.md` ("Existing tests")
- **Logged by**: orchestrator, `/quest-forge session-rest-read-only` (storva), at Warden's
  suggestion and the developer's request
- **Gap**: When a feature removes a behaviour, the Brief must list, file by file, every
  existing test that may change. When the removed field was the example input of tests across
  the codebase, that closed list is hard to get right before the code exists. Here it missed a
  whole file, and Warden blocked the review on it. The annex also checks one direction only:
  every changed test needs a Brief line, but nothing checks that every Brief line describes a
  change that happened. A line that permits more than was done could later cover a change
  nobody reviewed. Both gaps cost a fix cycle each.
- **Proposed rule**: A Brief may authorise "tests whose subject is the removed behaviour X"
  (deleted) and "tests that used X only as an example input" (retargeted, assertions kept)
  instead of a closed list of files. At Warden's review, the Checkpoint lists the files and
  test names actually changed. Warden checks both directions: each change fits an authorised
  subject or line, and each named line of the Brief matches a real change.
- **Evidence**: storva, 2026-12-17: `session-rest-read-only` Warden finding 1 (blocking:
  `components/SessionScreen.test.tsx` changes missing from criterion 5) and re-review finding
  N1 (criterion 5 named Finish tests that never changed and misnamed two retargeted cases).
- **Generalization test**: Yes. Any Quest that removes or replaces a behaviour already covered
  by tests hits it, whatever the domain.
- **Status**: accepted — guildhall 0.1.50, agent templates 0.1.23 (2026-12-20).
