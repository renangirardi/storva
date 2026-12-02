# ADR 0005: Session drafts in an editor outside React state

## Status
Accepted

Made by Artificer while implementing the amended `workout-session` Feature
Brief (scope items 4, 7 and 8). Confirmed by the
developer at Artificer's Checkpoint.

## Context
Typed values on `/session` are no longer written per keystroke. They are
written on blur, before actions, on `Finish`, on going to the background and
on leaving. A blur and the tap that caused it run in the same moment, so both
must see the latest text and must not write it twice. Saves and actions run in
order, and nothing may carry over from one session to another. React state is
a snapshot per render, which makes these rules hard to hold.

## Decision
`lib/db/createSessionEditor.ts` holds the drafts, the write queue and the
result messages of one session, with no React. The draft rules themselves are
pure functions in `lib/domain/sessionDrafts.ts`. `hooks/useSessionEditor.ts`
subscribes with `useSyncExternalStore` and makes a new editor whenever another
session is shown.

## Consequences
- Easier: the save rules can be tested without rendering, and a session's
  state cannot reach another one because each has its own editor and the
  fields are keyed by session.
- Leaving the screen starts its writes at once instead of queueing them, so
  IndexedDB orders them before the next screen's expiry check.
- Harder: the session screen is the one place in storva whose state is not
  plain React state. Forms with a `Save` button do not need this.
