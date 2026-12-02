import type { SessionExercise } from "./workoutSession";

/** A comparable local calendar date, `yyyymmdd`, in the device's time zone. */
export function localDateKey(date: Date): number {
  return (
    date.getFullYear() * 10_000 + (date.getMonth() + 1) * 100 + date.getDate()
  );
}

/**
 * Whether an in-progress session has expired (Feature Brief scope item 9):
 * the local calendar date of `now` is later than that of `startedAt`. It is a
 * change of day, not 24 hours. An earlier date (clock or time zone set back)
 * never expires a session. Both dates are read in the current time zone.
 */
export function isSessionExpired(startedAt: string, now: Date): boolean {
  return localDateKey(now) > localDateKey(new Date(startedAt));
}

export type SessionExpiryOutcome = "finished" | "discarded";

/** An expired session with a done set is finished; one without is discarded. */
export function sessionExpiryOutcome(session: {
  exercises: readonly Pick<SessionExercise, "sets">[];
}): SessionExpiryOutcome {
  const anyDone = session.exercises.some((entry) =>
    entry.sets.some((set) => set.done),
  );
  return anyDone ? "finished" : "discarded";
}
